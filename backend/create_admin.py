
from getpass import getpass

from app import get_db_connection
from werkzeug.security import generate_password_hash


def create_admin():
    name = input("Enter Admin name: ").strip()
    email = input("Enter Admin email: ").strip().lower()

    if not name or not email or "@" not in email:
        print("Invalid name or email.")
        return

    password = getpass("Create Admin password: ")
    confirm_password = getpass("Confirm Admin password: ")

    if len(password) < 12:
        print("Password must contain at least 12 characters.")
        return

    if password != confirm_password:
        print("Passwords do not match.")
        return

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            # Allow only the first Admin to be created this way.
            cursor.execute(
                "SELECT id FROM users WHERE account_type = %s LIMIT 1",
                ("Admin",)
            )

            if cursor.fetchone():
                print("An Admin account already exists.")
                return

            # Check whether this email is already registered.
            cursor.execute(
                "SELECT id FROM users WHERE email = %s LIMIT 1",
                (email,)
            )

            if cursor.fetchone():
                print("This email is already registered.")
                return

            password_hash = generate_password_hash(password)

            cursor.execute(
                """
                INSERT INTO users
                    (name, email, account_type, password_hash)
                VALUES (%s, %s, %s, %s)
                """,
                (name, email, "Admin", password_hash)
            )

        connection.commit()
        print("\nAdmin account created successfully!")

    except Exception:
        connection.rollback()
        print("Admin creation failed. Check the backend configuration.")

    finally:
        connection.close()


if __name__ == "__main__":
    create_admin()
