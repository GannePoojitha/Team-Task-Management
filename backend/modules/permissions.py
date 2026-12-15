
from functools import wraps

from flask import current_app, g, jsonify, session


def load_current_user():
    user_id = session.get("user_id")

    if user_id is None:
        return None

    connection = current_app.config["DB_CONNECT"]

    try:
        db = connection()

        try:
            with db.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT id, name, email, role, account_type
                    FROM users
                    WHERE id = %s
                    LIMIT 1
                    """,
                    (user_id,)
                )
                return cursor.fetchone()
        finally:
            db.close()

    except Exception:
        current_app.logger.exception("Unable to load current user")
        return None


def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        user = load_current_user()

        if user is None:
            session.clear()
            return jsonify({"error": "Please log in first"}), 401

        g.current_user = user

        return function(*args, **kwargs)

    return wrapper


def roles_required(*allowed_roles):
    def decorator(function):

        @login_required
        @wraps(function)
        def wrapper(*args, **kwargs):
            if g.current_user["account_type"] not in allowed_roles:
                return jsonify({
                    "error": "You do not have permission to perform this action"
                }), 403

            return function(*args, **kwargs)

        return wrapper

    return decorator
