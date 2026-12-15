
from datetime import date

from flask import Blueprint, current_app, g, jsonify, request

from modules.permissions import login_required, roles_required


task_bp = Blueprint("task_management", __name__)

VALID_PRIORITIES = ("Low", "Medium", "High")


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


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def error(message, status=400):
    return jsonify({"error": message}), status


TASK_SELECT = """
    SELECT
        t.id,
        t.title,
        t.description,
        t.priority,
        t.team_id,
        tm.name AS team_name,
        t.assigned_to,
        u.name AS assigned_employee,
        u.email AS assigned_employee_email,
        t.due_date,
        t.status,
        t.progress_percentage,
        t.created_at,
        t.updated_at
    FROM tasks t
    INNER JOIN teams tm ON tm.id = t.team_id
    LEFT JOIN users u ON u.id = t.assigned_to
"""


def serialize(row):
    result = dict(row)

    for field in ("due_date", "created_at", "updated_at"):
        value = result.get(field)
        if value is not None and hasattr(value, "isoformat"):
            result[field] = value.isoformat()

    return result


def parse_due_date(value):
    if value is None or value == "":
        return None

    if not isinstance(value, str):
        raise ValueError("Due date must use YYYY-MM-DD format")

    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValueError("Invalid due date. Use YYYY-MM-DD format")


def is_team_member(team_id, user_id):
    return bool(query(
        """
        SELECT user_id
        FROM team_members
        WHERE team_id = %s AND user_id = %s
        LIMIT 1
        """,
        (team_id, user_id)
    ))


def validate_assignment(team_id, assigned_to):
    if assigned_to is None:
        return None

    if type(assigned_to) is not int or assigned_to <= 0:
        return "assigned_to must be a positive user ID or null"

    members = query(
        """
        SELECT u.id, u.account_type
        FROM users u
        INNER JOIN team_members tm ON tm.user_id = u.id
        WHERE tm.team_id = %s AND u.id = %s
        LIMIT 1
        """,
        (team_id, assigned_to)
    )

    if not members:
        return "Assigned employee must belong to the selected team"

    if members[0]["account_type"] != "Employee":
        return "Tasks can only be assigned to Employee accounts"

    return None


def can_access_task(task):
    user = g.current_user

    if user["account_type"] == "Admin":
        return True

    if user["account_type"] == "Employee":
        return task["assigned_to"] == user["id"]

    if user["account_type"] == "Team Lead":
        return is_team_member(task["team_id"], user["id"])

    return False


def get_task(task_id):
    rows = query(
        TASK_SELECT + " WHERE t.id = %s LIMIT 1",
        (task_id,)
    )

    return rows[0] if rows else None


# Admin and Team Lead: Create a task.
# Team Leads can create tasks only in their own teams.
@task_bp.post("/tasks")
@roles_required("Admin", "Team Lead")
def create_task():
    data = body()

    allowed_fields = {
        "title",
        "description",
        "team_id",
        "assigned_to",
        "due_date",
        "priority",
    }

    if set(data) - allowed_fields:
        return error("Unexpected task fields supplied")

    title = data.get("title")
    description = data.get("description", "")
    team_id = data.get("team_id")
    assigned_to = data.get("assigned_to")
    priority = data.get("priority", "Medium")

    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 150:
        return error("Task title must contain 1 to 150 characters")

    if not isinstance(description, str):
        return error("Description must be text")

    if type(team_id) is not int or team_id <= 0:
        return error("A valid team_id is required")

    if priority not in VALID_PRIORITIES:
        return error("Priority must be Low, Medium or High")

    try:
        due_date = parse_due_date(data.get("due_date"))
    except ValueError as exc:
        return error(str(exc))

    teams = query(
        "SELECT id FROM teams WHERE id = %s LIMIT 1",
        (team_id,)
    )

    if not teams:
        return error("Team not found", 404)

    user = g.current_user

    if (
        user["account_type"] == "Team Lead"
        and not is_team_member(team_id, user["id"])
    ):
        return error("You can create tasks only for your own teams", 403)

    assignment_error = validate_assignment(team_id, assigned_to)

    if assignment_error:
        return error(assignment_error)

    _, task_id = query(
        """
        INSERT INTO tasks
            (title, description, priority, team_id,
             assigned_to, due_date, status, progress_percentage)
        VALUES (%s, %s, %s, %s, %s, %s, 'Pending', 0)
        """,
        (
            title.strip(),
            description,
            priority,
            team_id,
            assigned_to,
            due_date,
        ),
        write=True
    )

    task = get_task(task_id)

    return jsonify({
        "message": "Task created successfully",
        "task": serialize(task),
    }), 201


# Admin: View all tasks.
# Team Lead: View tasks from their teams.
# Employee: View tasks assigned to them.
@task_bp.get("/tasks")
@login_required
def list_tasks():
    user = g.current_user
    team_id = request.args.get("team_id")

    sql = TASK_SELECT
    params = []

    if user["account_type"] == "Team Lead":
        sql += """
            INNER JOIN team_members access_tm
                ON access_tm.team_id = t.team_id
                AND access_tm.user_id = %s
        """
        params.append(user["id"])

    elif user["account_type"] == "Employee":
        sql += " WHERE t.assigned_to = %s"
        params.append(user["id"])

    elif user["account_type"] != "Admin":
        return error("Access denied", 403)

    if team_id is not None:
        if not team_id.isascii() or not team_id.isdecimal():
            return error("Invalid team ID")

        if int(team_id) <= 0:
            return error("Invalid team ID")

        sql += " AND t.team_id = %s" if " WHERE " in sql else " WHERE t.team_id = %s"
        params.append(int(team_id))

    sql += " ORDER BY t.id DESC"

    rows = query(sql, tuple(params))

    return jsonify([serialize(row) for row in rows]), 200


# View one task according to the current user's permissions.
@task_bp.get("/tasks/<int:task_id>")
@login_required
def get_task_route(task_id):
    task = get_task(task_id)

    if not task:
        return error("Task not found", 404)

    if not can_access_task(task):
        return error("You do not have access to this task", 403)

    return jsonify(serialize(task)), 200


# Admin and Team Lead: Update task details.
@task_bp.patch("/tasks/<int:task_id>")
@roles_required("Admin", "Team Lead")
def update_task(task_id):
    task = get_task(task_id)

    if not task:
        return error("Task not found", 404)

    if not can_access_task(task):
        return error("You can update tasks only in your own teams", 403)

    data = body()

    allowed_fields = {
        "title",
        "description",
        "priority",
        "due_date",
        "assigned_to",
    }

    if not data or set(data) - allowed_fields:
        return error("Supply valid task fields only")

    fields = []
    values = []

    if "title" in data:
        title = data["title"]

        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 150:
            return error("Invalid task title")

        fields.append("title = %s")
        values.append(title.strip())

    if "description" in data:
        if not isinstance(data["description"], str):
            return error("Description must be text")

        fields.append("description = %s")
        values.append(data["description"])

    if "priority" in data:
        if data["priority"] not in VALID_PRIORITIES:
            return error("Priority must be Low, Medium or High")

        fields.append("priority = %s")
        values.append(data["priority"])

    if "due_date" in data:
        try:
            due_date = parse_due_date(data["due_date"])
        except ValueError as exc:
            return error(str(exc))

        fields.append("due_date = %s")
        values.append(due_date)

    if "assigned_to" in data:
        assigned_to = data["assigned_to"]
        assignment_error = validate_assignment(task["team_id"], assigned_to)

        if assignment_error:
            return error(assignment_error)

        fields.append("assigned_to = %s")
        values.append(assigned_to)

    query(
        "UPDATE tasks SET " + ", ".join(fields) + " WHERE id = %s",
        (*values, task_id),
        write=True
    )

    return jsonify({
        "message": "Task updated successfully",
        "task": serialize(get_task(task_id)),
    }), 200


# Admin only: Delete a task.
@task_bp.delete("/tasks/<int:task_id>")
@roles_required("Admin")
def delete_task(task_id):
    count, _ = query(
        "DELETE FROM tasks WHERE id = %s",
        (task_id,),
        write=True
    )

    if not count:
        return error("Task not found", 404)

    return jsonify({"message": "Task deleted successfully"}), 200
