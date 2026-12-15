
from functools import wraps

from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import check_password_hash


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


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


def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return error("Please log in first", 401)
        return function(*args, **kwargs)
    return wrapper


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return error("A valid JSON request is required")

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return error("Email and password are required")

    email = email.strip().lower()

    if not email or not password:
        return error("Email and password are required")

    users = query(
        """
        SELECT id, name, email, role, account_type, password_hash
        FROM users
        WHERE email = %s
        LIMIT 1
        """,
        (email,)
    )

    if not users:
        return error("Invalid email or password", 401)

    user = users[0]
    password_hash = user.get("password_hash")

    if not password_hash:
        return error("This account does not have a login password. Contact the administrator.", 403)

    try:
        valid_password = check_password_hash(password_hash, password)
    except (ValueError, TypeError):
        valid_password = False

    if not valid_password:
        return error("Invalid email or password", 401)

    session.clear()
    session["user_id"] = user["id"]

    return jsonify({
        "message": "Login successful",
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "account_type": user["account_type"]
        }
    }), 200


@auth_bp.get("/me")
@login_required
def current_user():
    users = query(
        """
        SELECT id, name, email, role, account_type
        FROM users
        WHERE id = %s
        LIMIT 1
        """,
        (session["user_id"],)
    )

    if not users:
        session.clear()
        return error("Account no longer exists. Please log in again.", 401)

    return jsonify({"user": users[0]}), 200


@auth_bp.post("/logout")
@login_required
def logout():
    session.clear()
    return jsonify({"message": "Logout successful"}), 200
