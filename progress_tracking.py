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


progress_bp = Blueprint("progress_tracking", __name__)


@progress_bp.put("/tasks/<int:task_id>/progress")
def update_progress(task_id):
    """Set task completion percentage to an integer from 0 through 100."""
    data = body()
    if set(data) != {"progress_percentage"}:
        return error("Provide progress_percentage only")

    progress = data["progress_percentage"]
    if type(progress) is not int or not 0 <= progress <= 100:
        return error("progress_percentage must be an integer from 0 to 100")

    if not query("SELECT id FROM tasks WHERE id = %s", (task_id,)):
        return error("Task not found", 404)

    query(
        "UPDATE tasks SET progress_percentage = %s WHERE id = %s",
        (progress, task_id), write=True
    )
    return jsonify({"message": "Task progress updated", "task_id": task_id, "progress_percentage": progress})


@progress_bp.get("/tasks/<int:task_id>/progress")
def get_progress(task_id):
    rows = query(
        "SELECT id, title, team_id, progress_percentage, status "
        "FROM tasks WHERE id = %s",
        (task_id,)
    )
    if not rows:
        return error("Task not found", 404)
    return jsonify(rows[0])


@progress_bp.get("/tasks/progress-summary")
def progress_summary():
    """Return task count and average progress, optionally for one team."""
    team_id = request.args.get("team_id")
    if team_id is None:
        rows = query(
            "SELECT COUNT(*) AS total_tasks, "
            "COALESCE(AVG(progress_percentage), 0) AS average_progress, "
            "SUM(CASE WHEN progress_percentage = 100 THEN 1 ELSE 0 END) AS completed_by_progress "
            "FROM tasks"
        )
    else:
        if not team_id.isascii() or not team_id.isdecimal() or len(team_id) > 18 or int(team_id) <= 0:
            return error("Invalid team_id")
        rows = query(
            "SELECT COUNT(*) AS total_tasks, "
            "COALESCE(AVG(progress_percentage), 0) AS average_progress, "
            "SUM(CASE WHEN progress_percentage = 100 THEN 1 ELSE 0 END) AS completed_by_progress "
            "FROM tasks WHERE team_id = %s",
            (int(team_id),)
        )

    result = dict(rows[0])
    result["average_progress"] = round(float(result["average_progress"]), 2)
    result["completed_by_progress"] = result["completed_by_progress"] or 0
    return jsonify(result)
