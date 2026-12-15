
from getpass import getpass

from app import get_db_connection
from werkzeug.security import generate_password_hash


def reset_employee_password():
    email = input("Enter Employee email: ").strip().lower()

    password = getpass("Enter new Employee password: ")
    confirm = getpass("Confirm new Employee password: ")

    if len(password) < 12:
        print("Password must contain at least 12 characters.")
        return

    if password != confirm:
        print("Passwords do not match.")
        return

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, name, account_type
                FROM users
                WHERE email = %s
                LIMIT 1
                """,
                (email,)
            )

            user = cursor.fetchone()

            if not user:
                print("No account found with this email.")
                return

            if user["account_type"] != "Employee":
                print("This account is not an Employee account.")
                return

            password_hash = generate_password_hash(password)

            cursor.execute(
                """
                UPDATE users
                SET password_hash = %s
                WHERE id = %s
                """,
                (password_hash, user["id"])
            )

        connection.commit()
        print("Employee password updated successfully!")

    except Exception as error:
        connection.rollback()
        print("Password reset failed:", error)

    finally:
        connection.close()


if __name__ == "__main__":
    reset_employee_password()
