from datetime import date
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


deadline_bp = Blueprint("deadline_management", __name__)


def format_rows(rows):
    for row in rows:
        value = row.get("due_date")
        if value is not None and hasattr(value, "isoformat"):
            row["due_date"] = value.isoformat()
    return rows


@deadline_bp.put("/tasks/<int:task_id>/deadline")
def set_deadline(task_id):
    """Set or change a task deadline. Date format: YYYY-MM-DD."""
    data = body()
    if set(data) != {"due_date"}:
        return error("Provide due_date in YYYY-MM-DD format")

    deadline = data["due_date"]
    if not isinstance(deadline, str):
        return error("due_date must be a date string in YYYY-MM-DD format")
    try:
        parsed_date = date.fromisoformat(deadline)
    except ValueError:
        return error("Invalid date. Use YYYY-MM-DD format")
    if parsed_date.isoformat() != deadline:
        return error("Invalid date. Use YYYY-MM-DD format")

    if not query("SELECT id FROM tasks WHERE id = %s", (task_id,)):
        return error("Task not found", 404)

    query(
        "UPDATE tasks SET due_date = %s WHERE id = %s",
        (deadline, task_id), write=True
    )
    return jsonify({"message": "Deadline saved successfully", "task_id": task_id, "due_date": deadline})


@deadline_bp.get("/tasks/<int:task_id>/deadline")
def get_deadline(task_id):
    rows = query(
        "SELECT id, title, due_date FROM tasks WHERE id = %s",
        (task_id,)
    )
    if not rows:
        return error("Task not found", 404)
    return jsonify(format_rows(rows)[0])


@deadline_bp.delete("/tasks/<int:task_id>/deadline")
def remove_deadline(task_id):
    if not query("SELECT id FROM tasks WHERE id = %s", (task_id,)):
        return error("Task not found", 404)
    query(
        "UPDATE tasks SET due_date = NULL WHERE id = %s",
        (task_id,), write=True
    )
    return jsonify({"message": "Deadline removed", "task_id": task_id})


@deadline_bp.get("/tasks/deadlines/overdue")
def list_overdue_tasks():
    """Return unfinished tasks whose deadlines are before today's date."""
    rows = query(
        "SELECT id, title, team_id, assigned_to, due_date, status "
        "FROM tasks WHERE due_date < %s AND status <> %s "
        "ORDER BY due_date, id",
        (date.today().isoformat(), "Completed")
    )
    return jsonify(format_rows(rows))
