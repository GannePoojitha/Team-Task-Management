
from functools import wraps

import pymysql
from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import generate_password_hash


users_bp = Blueprint(
    "users",
    __name__,
    url_prefix="/api/users"
)


def query(sql, params=()):
    connection = current_app.config["DB_CONNECT"]()

    try:
        with connection.cursor() as cursor:
            cursor.execute(sql, params)
            return cursor.fetchall()
    finally:
        connection.close()


def error(message, status=400):
    return jsonify({"error": message}), status


def admin_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):

        if "user_id" not in session:
            return error("Please log in first", 401)

        users = query(
            """
            SELECT account_type
            FROM users
            WHERE id = %s
            LIMIT 1
            """,
            (session["user_id"],)
        )

        if not users:
            session.clear()
            return error("Account not found. Please log in again.", 401)

        if users[0]["account_type"] != "Admin":
            return error("Admin access required", 403)

        return function(*args, **kwargs)

    return wrapper


# Admin: View all users
@users_bp.get("")
@admin_required
def get_users():

    users = query(
        """
        SELECT id, name, email, role, account_type, created_at
        FROM users
        ORDER BY id DESC
        """
    )

    return jsonify({"users": users}), 200


# Admin: Create a Team Lead or Employee
@users_bp.post("")
@admin_required
def create_user():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error("Valid JSON data is required")

    name = data.get("name")
    email = data.get("email")
    role = data.get("role", "Developer")
    account_type = data.get("account_type")
    password = data.get("password")

    if not all(
        isinstance(value, str)
        for value in (name, email, role, account_type, password)
    ):
        return error("Name, email, role, account type and password are required")

    name = name.strip()
    email = email.strip().lower()
    role = role.strip()
    account_type = account_type.strip()
    password = password.strip()

    if not name or not email or "@" not in email:
        return error("Enter a valid name and email")

    if not role or len(role) > 50:
        return error("Work role must contain 1 to 50 characters")

    if account_type not in ("Team Lead", "Employee"):
        return error("Only Team Lead and Employee accounts can be created here")

    if len(password) < 12:
        return error("Initial password must contain at least 12 characters")

    password_hash = generate_password_hash(password)

    connection = current_app.config["DB_CONNECT"]()

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO users
                    (name, email, role, account_type, password_hash)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (name, email, role, account_type, password_hash)
            )

            new_user_id = cursor.lastrowid

        connection.commit()

        return jsonify({
            "message": "User account created successfully",
            "user": {
                "id": new_user_id,
                "name": name,
                "email": email,
                "role": role,
                "account_type": account_type
            }
        }), 201

    except pymysql.err.IntegrityError:
        connection.rollback()
        return error("This email address is already registered", 409)

    except Exception:
        connection.rollback()
        current_app.logger.exception("User creation failed")
        return error("Unable to create user account", 500)

    finally:
        connection.close()
