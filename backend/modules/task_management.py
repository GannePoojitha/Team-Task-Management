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

task_bp = Blueprint("task_management", __name__)
FIELDS = "id, title, description, team_id, assigned_to, due_date, status"


def serialize(row):
    row = dict(row)
    if row["due_date"] is not None and hasattr(row["due_date"], "isoformat"):
        row["due_date"] = row["due_date"].isoformat()
    return row


@task_bp.post("/tasks")
def create_task():
    data = body()
    title, team_id = data.get("title"), data.get("team_id")
    description = data.get("description", "")
    if set(data) - {"title", "description", "team_id"}:
        return error("Only title, description and team_id are accepted")
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 150:
        return error("Task title must contain 1–150 characters")
    if type(team_id) is not int or team_id <= 0 or not isinstance(description, str):
        return error("Invalid team ID or description")
    if not query("SELECT id FROM teams WHERE id = %s", (team_id,)):
        return error("Team not found", 404)
    _, task_id = query("INSERT INTO tasks (title, description, team_id, status) VALUES (%s, %s, %s, %s)", (title.strip(), description, team_id, "Pending"), write=True)
    return jsonify({"id": task_id, "title": title.strip(), "description": description, "team_id": team_id, "status": "Pending"}), 201


@task_bp.get("/tasks")
def list_tasks():
    team_id = request.args.get("team_id")
    if team_id is None:
        rows = query(f"SELECT {FIELDS} FROM tasks ORDER BY id")
    else:
        if not team_id.isascii() or not team_id.isdecimal() or len(team_id) > 18 or int(team_id) <= 0:
            return error("Invalid team ID")
        rows = query(f"SELECT {FIELDS} FROM tasks WHERE team_id = %s ORDER BY id", (int(team_id),))
    return jsonify([serialize(row) for row in rows])


@task_bp.get("/tasks/<int:task_id>")
def get_task(task_id):
    rows = query(f"SELECT {FIELDS} FROM tasks WHERE id = %s", (task_id,))
    return jsonify(serialize(rows[0])) if rows else error("Task not found", 404)


@task_bp.patch("/tasks/<int:task_id>")
def update_task(task_id):
    data = body()
    if not data or set(data) - {"title", "description"}:
        return error("Supply title or description only")
    fields, values = [], []
    if "title" in data:
        title = data["title"]
        if not isinstance(title, str) or not title.strip() or len(title.strip()) > 150:
            return error("Invalid title")
        fields.append("title = %s")
        values.append(title.strip())
    if "description" in data:
        if not isinstance(data["description"], str):
            return error("Description must be text")
        fields.append("description = %s")
        values.append(data["description"])
    # SQL field names are fixed above; user values are always parameters.
    query("UPDATE tasks SET " + ", ".join(fields) + " WHERE id = %s", (*values, task_id), write=True)
    return get_task(task_id)


@task_bp.delete("/tasks/<int:task_id>")
def delete_task(task_id):
    count, _ = query("DELETE FROM tasks WHERE id = %s", (task_id,), write=True)
    return jsonify({"message": "Task deleted"}) if count else error("Task not found", 404)
