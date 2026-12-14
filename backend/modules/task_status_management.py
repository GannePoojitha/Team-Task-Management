from flask import Blueprint, current_app, jsonify, request

# The main application supplies a new PyMySQL connection per call,
# configured with DictCursor and autocommit=False.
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

status_bp = Blueprint("task_status_management", __name__)
VALID_STATUSES = ("Pending", "In Progress", "Completed")


@status_bp.get("/tasks/<int:task_id>/status")
def get_status(task_id):
    rows = query("SELECT id, status FROM tasks WHERE id = %s", (task_id,))
    return jsonify(rows[0]) if rows else error("Task not found", 404)


@status_bp.patch("/tasks/<int:task_id>/status")
def update_status(task_id):
    data = body()
    status = data.get("status")
    if set(data) != {"status"} or status not in VALID_STATUSES:
        return jsonify({"error": "Invalid status", "allowed_statuses": VALID_STATUSES}), 400
    query("UPDATE tasks SET status = %s WHERE id = %s", (status, task_id), write=True)
    return get_status(task_id)


@status_bp.get("/tasks/status")
def filter_status():
    status = request.args.get("status", "All")
    sql = "SELECT id, title, team_id, assigned_to, due_date, status FROM tasks"
    if status == "All":
        rows = query(sql + " ORDER BY id")
    elif status in VALID_STATUSES:
        rows = query(sql + " WHERE status = %s ORDER BY id", (status,))
    else:
        return error("Invalid status")
    for row in rows:
        if row["due_date"] is not None and hasattr(row["due_date"], "isoformat"):
            row["due_date"] = row["due_date"].isoformat()
    return jsonify(rows)


@status_bp.get("/tasks/status-summary")
def status_summary():
    rows = query("SELECT status, COUNT(*) AS count FROM tasks GROUP BY status")
    counts = {row["status"]: row["count"] for row in rows}
    return jsonify({"pending": counts.get("Pending", 0),
                    "in_progress": counts.get("In Progress", 0),
                    "completed": counts.get("Completed", 0),
                    "total": sum(counts.values())})
