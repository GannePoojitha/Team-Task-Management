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

team_bp = Blueprint("team_management", __name__)


@team_bp.post("/teams")
def create_team():
    data = body()
    name = data.get("name")
    description = data.get("description", "")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100:
        return error("Team name must contain 1–100 characters")
    if not isinstance(description, str):
        return error("Description must be text")
    if query("SELECT id FROM teams WHERE name = %s", (name.strip(),)):
        return error("Team already exists", 409)
    _, team_id = query("INSERT INTO teams (name, description) VALUES (%s, %s)",
                       (name.strip(), description), write=True)
    return jsonify({"id": team_id, "name": name.strip(), "description": description}), 201


@team_bp.get("/teams")
def list_teams():
    return jsonify(query("SELECT id, name, description FROM teams ORDER BY id"))


@team_bp.get("/teams/<int:team_id>")
def get_team(team_id):
    rows = query("SELECT id, name, description FROM teams WHERE id = %s", (team_id,))
    if not rows:
        return error("Team not found", 404)
    team = rows[0]
    team["members"] = query("SELECT user_id FROM team_members WHERE team_id = %s ORDER BY user_id", (team_id,))
    return jsonify(team)


@team_bp.patch("/teams/<int:team_id>")
def update_team(team_id):
    rows = query("SELECT id, name, description FROM teams WHERE id = %s", (team_id,))
    if not rows:
        return error("Team not found", 404)
    data = body()
    if not data or set(data) - {"name", "description"}:
        return error("Supply name or description only")
    name = data.get("name", rows[0]["name"])
    description = data.get("description", rows[0]["description"])
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100 or not isinstance(description, str):
        return error("Invalid name or description")
    if query("SELECT id FROM teams WHERE name = %s AND id <> %s", (name.strip(), team_id)):
        return error("Team already exists", 409)
    query("UPDATE teams SET name = %s, description = %s WHERE id = %s", (name.strip(), description, team_id), write=True)
    return get_team(team_id)


@team_bp.delete("/teams/<int:team_id>")
def delete_team(team_id):
    if query("SELECT id FROM tasks WHERE team_id = %s", (team_id,)):
        return error("Remove team tasks before deleting the team", 409)
    if query("SELECT user_id FROM team_members WHERE team_id = %s", (team_id,)):
        return error("Remove team members before deleting the team", 409)
    count, _ = query("DELETE FROM teams WHERE id = %s", (team_id,), write=True)
    return (jsonify({"message": "Team deleted"}) if count else error("Team not found", 404))


@team_bp.post("/teams/<int:team_id>/members")
def add_member(team_id):
    user_id = body().get("user_id")
    if type(user_id) is not int or user_id <= 0:
        return error("Positive integer user_id required")
    if not query("SELECT id FROM teams WHERE id = %s", (team_id,)):
        return error("Team not found", 404)
    if not query("SELECT id FROM users WHERE id = %s", (user_id,)):
        return error("User not found", 404)
    if query("SELECT user_id FROM team_members WHERE team_id = %s AND user_id = %s", (team_id, user_id)):
        return error("Member already exists", 409)
    query("INSERT INTO team_members (team_id, user_id) VALUES (%s, %s)", (team_id, user_id), write=True)
    return jsonify({"team_id": team_id, "user_id": user_id}), 201


@team_bp.delete("/teams/<int:team_id>/members/<int:user_id>")
def remove_member(team_id, user_id):
    if query("SELECT id FROM tasks WHERE team_id = %s AND assigned_to = %s", (team_id, user_id)):
        return error("Reassign member tasks first", 409)
    count, _ = query("DELETE FROM team_members WHERE team_id = %s AND user_id = %s", (team_id, user_id), write=True)
    return jsonify({"message": "Member removed"}) if count else error("Member not found", 404)
