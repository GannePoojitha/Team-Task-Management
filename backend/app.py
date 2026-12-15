
import os
from pathlib import Path

import pymysql
from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from pymysql.cursors import DictCursor

from modules.auth import auth_bp
from modules.user_management import users_bp
from modules.task_management import task_bp
from modules.team_management import team_bp
from modules.task_status_management import status_bp


# Load environment variables from backend/.env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

# Validate required configuration
required_variables = [
    "FLASK_SECRET_KEY",
    "DB_HOST",
    "DB_USER",
    "DB_PASSWORD",
    "DB_NAME",
    "DB_PORT",
]

missing_variables = [
    variable for variable in required_variables
    if not os.getenv(variable)
]

if missing_variables:
    raise RuntimeError(
        "Missing environment variables in backend/.env: "
        + ", ".join(missing_variables)
    )


app = Flask(__name__)

# Session configuration
app.config["SECRET_KEY"] = os.getenv("FLASK_SECRET_KEY")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = False  # Local development only


# Allow the React/Vite frontend to send session cookies
CORS(
    app,
    origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    supports_credentials=True,
)


def get_db_connection():
    return pymysql.connect(
        host=os.getenv("DB_HOST"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME"),
        port=int(os.getenv("DB_PORT", "3306")),
        cursorclass=DictCursor,
        autocommit=False,
    )


app.config["DB_CONNECT"] = get_db_connection


# Register application modules
# Register application modules
app.register_blueprint(auth_bp)
app.register_blueprint(users_bp)
app.register_blueprint(task_bp, url_prefix="/api")
app.register_blueprint(team_bp, url_prefix="/api")
app.register_blueprint(status_bp, url_prefix="/api")

@app.route("/")
def home():
    return jsonify({
        "message": "Task Management Backend is running"
    })


@app.route("/api/health")
def health():
    try:
        connection = get_db_connection()
        connection.close()

        return jsonify({
            "message": "Backend connected to MySQL successfully"
        }), 200

    except Exception:
        app.logger.exception("Database health check failed")

        return jsonify({
            "error": "Database connection failed"
        }), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
