
from flask import Blueprint, current_app, g, jsonify, request

from modules.permissions import login_required, roles_required


team_bp = Blueprint("team_management", __name__)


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


# Admin: Create a team
@team_bp.post("/teams")
@roles_required("Admin")
def create_team():
    data = body()

    name = data.get("name")
    description = data.get("description", "")

    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100:
        return error("Team name must contain 1 to 100 characters")

    if not isinstance(description, str):
        return error("Description must be text")

    if query("SELECT id FROM teams WHERE name = %s", (name.strip(),)):
        return error("Team already exists", 409)

    _, team_id = query(
        "INSERT INTO teams (name, description) VALUES (%s, %s)",
        (name.strip(), description),
        write=True
    )

    return jsonify({
        "id": team_id,
        "name": name.strip(),
        "description": description
    }), 201


# Admin: View all teams.
# Team Leads and Employees: View only their membership teams.
@team_bp.get("/teams")
@login_required
def list_teams():
    user = g.current_user

    if user["account_type"] == "Admin":
        teams = query(
            "SELECT id, name, description FROM teams ORDER BY id"
        )
    else:
        teams = query(
            """
            SELECT t.id, t.name, t.description
            FROM teams t
            INNER JOIN team_members tm ON tm.team_id = t.id
            WHERE tm.user_id = %s
            ORDER BY t.id
            """,
            (user["id"],)
        )

    return jsonify(teams), 200


# View team details.
# Non-admin users must belong to that team.
@team_bp.get("/teams/<int:team_id>")
@login_required
def get_team(team_id):
    user = g.current_user

    teams = query(
        "SELECT id, name, description FROM teams WHERE id = %s",
        (team_id,)
    )

    if not teams:
        return error("Team not found", 404)

    if user["account_type"] != "Admin":
        membership = query(
            """
            SELECT user_id
            FROM team_members
            WHERE team_id = %s AND user_id = %s
            """,
            (team_id, user["id"])
        )

        if not membership:
            return error("You do not have access to this team", 403)

    team = teams[0]

    team["members"] = query(
        """
        SELECT
            u.id AS user_id,
            u.name,
            u.email,
            u.role,
            u.account_type
        FROM team_members tm
        INNER JOIN users u ON u.id = tm.user_id
        WHERE tm.team_id = %s
        ORDER BY u.id
        """,
        (team_id,)
    )

    return jsonify(team), 200


# Admin only: Update a team.
@team_bp.patch("/teams/<int:team_id>")
@roles_required("Admin")
def update_team(team_id):
    teams = query(
        "SELECT id, name, description FROM teams WHERE id = %s",
        (team_id,)
    )

    if not teams:
        return error("Team not found", 404)

    data = body()

    if not data or set(data) - {"name", "description"}:
        return error("Supply name or description only")

    name = data.get("name", teams[0]["name"])
    description = data.get("description", teams[0]["description"])

    if (
        not isinstance(name, str)
        or not name.strip()
        or len(name.strip()) > 100
        or not isinstance(description, str)
    ):
        return error("Invalid name or description")

    if query(
        "SELECT id FROM teams WHERE name = %s AND id <> %s",
        (name.strip(), team_id)
    ):
        return error("Team already exists", 409)

    query(
        """
        UPDATE teams
        SET name = %s, description = %s
        WHERE id = %s
        """,
        (name.strip(), description, team_id),
        write=True
    )

    return get_team(team_id)


# Admin only: Delete a team.
@team_bp.delete("/teams/<int:team_id>")
@roles_required("Admin")
def delete_team(team_id):
    if not query("SELECT id FROM teams WHERE id = %s", (team_id,)):
        return error("Team not found", 404)

    if query("SELECT id FROM tasks WHERE team_id = %s", (team_id,)):
        return error("Remove team tasks before deleting the team", 409)

    if query("SELECT user_id FROM team_members WHERE team_id = %s", (team_id,)):
        return error("Remove team members before deleting the team", 409)

    count, _ = query(
        "DELETE FROM teams WHERE id = %s",
        (team_id,),
        write=True
    )

    return jsonify({"message": "Team deleted"}), 200 if count else 404


# Admin only: Add a Team Lead or Employee to a team.
@team_bp.post("/teams/<int:team_id>/members")
@roles_required("Admin")
def add_member(team_id):
    data = body()
    user_id = data.get("user_id")

    if type(user_id) is not int or user_id <= 0:
        return error("Positive integer user_id required")

    if not query("SELECT id FROM teams WHERE id = %s", (team_id,)):
        return error("Team not found", 404)

    users = query(
        """
        SELECT id, name, account_type
        FROM users
        WHERE id = %s
        """,
        (user_id,)
    )

    if not users:
        return error("User not found", 404)

    if users[0]["account_type"] not in ("Team Lead", "Employee"):
        return error("Only Team Leads and Employees can join a team", 400)

    if query(
        """
        SELECT user_id
        FROM team_members
        WHERE team_id = %s AND user_id = %s
        """,
        (team_id, user_id)
    ):
        return error("Member already exists", 409)

    query(
        """
        INSERT INTO team_members (team_id, user_id)
        VALUES (%s, %s)
        """,
        (team_id, user_id),
        write=True
    )

    return jsonify({
        "message": "Team member added successfully",
        "team_id": team_id,
        "user_id": user_id,
        "name": users[0]["name"],
        "account_type": users[0]["account_type"]
    }), 201


# Admin only: Remove a member.
@team_bp.delete("/teams/<int:team_id>/members/<int:user_id>")
@roles_required("Admin")
def remove_member(team_id, user_id):
    if query(
        """
        SELECT id FROM tasks
        WHERE team_id = %s AND assigned_to = %s
        """,
        (team_id, user_id)
    ):
        return error("Reassign member tasks first", 409)

    count, _ = query(
        """
        DELETE FROM team_members
        WHERE team_id = %s AND user_id = %s
        """,
        (team_id, user_id),
        write=True
    )

    if not count:
        return error("Member not found", 404)

    return jsonify({"message": "Member removed successfully"}), 200
