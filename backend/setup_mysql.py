import sys
import os
import pymysql
from urllib.parse import quote_plus

def test_and_init_mysql(user="root", password="", host="localhost", port=3306, db_name="learngen"):
    print(f"[*] Attempting connection to MySQL at {host}:{port} as user '{user}'...")
    try:
        conn = pymysql.connect(
            host=host,
            user=user,
            password=password,
            port=int(port),
            charset="utf8mb4",
            autocommit=True
        )
        with conn.cursor() as cursor:
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")
            print(f"[+] Database `{db_name}` is ready!")
        conn.close()
        return True
    except pymysql.MySQLError as e:
        print(f"[-] Connection failed: {e}")
        return False

if __name__ == "__main__":
    pwd = sys.argv[1] if len(sys.argv) > 1 else ""
    usr = sys.argv[2] if len(sys.argv) > 2 else "root"
    test_and_init_mysql(user=usr, password=pwd)

