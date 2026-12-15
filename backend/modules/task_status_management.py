
from flask import Blueprint, current_app, g, jsonify, request

from modules.permissions import login_required


status_bp = Blueprint("task_status_management", __name__)

VALID_STATUSES = ("Pending", "In Progress", "Completed")


def query(sql, params=(), *, write=False):
    connection = current_app.config["DB_CONNECT"]()

    try:
        with connection.cursor() as cursor:
            cursor.execute(sql, params)

            if write:
                result = (cursor.rowcount, cursor.lastrowid)
            else:
                result = cursor.fetchall()

        if write:
            connection.commit()

        return result

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


def error(message, status=400):
    return jsonify({"error": message}), status


def get_task(task_id):
    rows = query(
        """
        SELECT id, team_id, assigned_to, status, progress_percentage
        FROM tasks
        WHERE id = %s
        LIMIT 1
        """,
        (task_id,)
    )

    return rows[0] if rows else None


def can_access_task(task):
    user = g.current_user

    if user["account_type"] == "Admin":
        return True

    if user["account_type"] == "Employee":
        return task["assigned_to"] == user["id"]

    if user["account_type"] == "Team Lead":
        memberships = query(
            """
            SELECT user_id
            FROM team_members
            WHERE team_id = %s AND user_id = %s
            LIMIT 1
            """,
            (task["team_id"], user["id"])
        )

        return bool(memberships)

    return False


def scoped_task_query():
    user = g.current_user

    if user["account_type"] == "Admin":
        return "", []

    if user["account_type"] == "Employee":
        return " WHERE assigned_to = %s", [user["id"]]

    if user["account_type"] == "Team Lead":
        return (
            """
            WHERE team_id IN (
                SELECT team_id
                FROM team_members
                WHERE user_id = %s
            )
            """,
            [user["id"]]
        )

    return " WHERE 1 = 0", []


# Get the status of a task the current user can access.
@status_bp.get("/tasks/<int:task_id>/status")
@login_required
def get_status(task_id):
    task = get_task(task_id)

    if not task:
        return error("Task not found", 404)

    if not can_access_task(task):
        return error("You do not have access to this task", 403)

    return jsonify({
        "id": task["id"],
        "status": task["status"],
        "progress_percentage": task["progress_percentage"]
    }), 200


# Admin, Team Lead and assigned Employee can update task progress.
@status_bp.patch("/tasks/<int:task_id>/status")
@login_required
def update_status(task_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error("Valid JSON data is required")

    if not data or set(data) - {"status", "progress_percentage"}:
        return error("Supply status and optional progress_percentage only")

    status = data.get("status")

    if status not in VALID_STATUSES:
        return jsonify({
            "error": "Invalid status",
            "allowed_statuses": VALID_STATUSES
        }), 400

    task = get_task(task_id)

    if not task:
        return error("Task not found", 404)

    if not can_access_task(task):
        return error("You do not have permission to update this task", 403)

    if status == "Completed":
        progress = 100

    elif status == "Pending":
        progress = 0

    else:
        progress = data.get(
            "progress_percentage",
            task["progress_percentage"]
            if task["status"] == "In Progress"
            else 50
        )

        if type(progress) is not int or not 1 <= progress <= 99:
            return error(
                "In Progress tasks require progress_percentage from 1 to 99"
            )

    query(
        """
        UPDATE tasks
        SET status = %s, progress_percentage = %s
        WHERE id = %s
        """,
        (status, progress, task_id),
        write=True
    )

    return jsonify({
        "id": task_id,
        "status": status,
        "progress_percentage": progress,
        "message": "Task progress updated successfully"
    }), 200


# Filter tasks visible to the current user.
@status_bp.get("/tasks/status")
@login_required
def filter_status():
    status = request.args.get("status", "All")

    if status != "All" and status not in VALID_STATUSES:
        return error("Invalid status")

    scope_sql, params = scoped_task_query()

    sql = """
        SELECT
            t.id,
            t.title,
            t.priority,
            t.team_id,
            tm.name AS team_name,
            t.assigned_to,
            u.name AS assigned_employee,
            t.due_date,
            t.status,
            t.progress_percentage
        FROM tasks t
        INNER JOIN teams tm ON tm.id = t.team_id
        LEFT JOIN users u ON u.id = t.assigned_to
    """

    # Qualify the scope columns because the query uses table aliases.
    if g.current_user["account_type"] == "Employee":
        scope_sql = " WHERE t.assigned_to = %s"
    elif g.current_user["account_type"] == "Team Lead":
        scope_sql = """
            WHERE t.team_id IN (
                SELECT team_id FROM team_members WHERE user_id = %s
            )
        """
    else:
        scope_sql = ""

    if status != "All":
        scope_sql += " AND t.status = %s" if scope_sql else " WHERE t.status = %s"
        params.append(status)

    sql += scope_sql + " ORDER BY t.id DESC"

    rows = query(sql, tuple(params))

    for row in rows:
        if row["due_date"] is not None and hasattr(row["due_date"], "isoformat"):
            row["due_date"] = row["due_date"].isoformat()

    return jsonify(rows), 200


# Dashboard statistics, restricted to the current user's scope.
@status_bp.get("/tasks/status-summary")
@login_required
def status_summary():
    scope_sql, params = scoped_task_query()

    rows = query(
        """
        SELECT status, COUNT(*) AS count
        FROM tasks
        """
        + scope_sql
        + " GROUP BY status",
        tuple(params)
    )

    counts = {row["status"]: row["count"] for row in rows}

    pending = counts.get("Pending", 0)
    in_progress = counts.get("In Progress", 0)
    completed = counts.get("Completed", 0)
    total = pending + in_progress + completed

    return jsonify({
        "pending": pending,
        "in_progress": in_progress,
        "completed": completed,
        "total": total,
        "completion_percentage": (
            round(completed * 100 / total) if total else 0
        )
    }), 200
