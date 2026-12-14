from flask import Blueprint, current_app, jsonify, request


def query(sql, params=(), *, write=False):
    connection = current_app.config["DB_CONNECT"]()
    try:
        with connection.cursor() as cursor:
            cursor.execute(sql, params)
            result = (cursor.rowcount, cursor.lastrowid) if write else cursor.fetchall()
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


assignment_bp = Blueprint("task_assignment", __name__)


@assignment_bp.put("/tasks/<int:task_id>/assignment")
def assign_task(task_id):
    """Assign or reassign a task to a member of its team."""
    data = body()
    if set(data) != {"user_id"}:
        return error("Provide only user_id. Use null to unassign a task.")

    user_id = data["user_id"]
    task_rows = query(
        "SELECT id, team_id, assigned_to FROM tasks WHERE id = %s",
        (task_id,)
    )
    if not task_rows:
        return error("Task not found", 404)

    if user_id is None:
        query(
            "UPDATE tasks SET assigned_to = NULL WHERE id = %s",
            (task_id,), write=True
        )
        return jsonify({"message": "Task unassigned", "task_id": task_id, "assigned_to": None})

    if type(user_id) is not int or user_id <= 0:
        return error("user_id must be a positive integer or null")

    team_id = task_rows[0]["team_id"]
    member_rows = query(
        "SELECT user_id FROM team_members WHERE team_id = %s AND user_id = %s",
        (team_id, user_id)
    )
    if not member_rows:
        return error("User is not a member of this task's team", 400)

    query(
        "UPDATE tasks SET assigned_to = %s WHERE id = %s",
        (user_id, task_id), write=True
    )
    return jsonify({"message": "Task assigned successfully", "task_id": task_id, "team_id": team_id, "assigned_to": user_id})


@assignment_bp.get("/tasks/<int:task_id>/assignment")
def get_task_assignment(task_id):
    rows = query(
        "SELECT id, team_id, assigned_to FROM tasks WHERE id = %s",
        (task_id,)
    )
    if not rows:
        return error("Task not found", 404)
    return jsonify(rows[0])


@assignment_bp.get("/users/<int:user_id>/tasks")
def get_user_tasks(user_id):
    """List tasks currently assigned to a user."""
    if not query("SELECT id FROM users WHERE id = %s", (user_id,)):
        return error("User not found", 404)
    rows = query(
        "SELECT id, title, description, team_id, assigned_to, due_date, status "
        "FROM tasks WHERE assigned_to = %s ORDER BY id",
        (user_id,)
    )
    for row in rows:
        if row.get("due_date") is not None and hasattr(row["due_date"], "isoformat"):
            row["due_date"] = row["due_date"].isoformat()
    return jsonify(rows)
