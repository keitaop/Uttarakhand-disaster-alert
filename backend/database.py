import sqlite3
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_PATH = BASE_DIR / "data" / "incidents.db"


def get_connection():
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():
    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS incidents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            district TEXT NOT NULL,
            incident_type TEXT NOT NULL,
            description TEXT NOT NULL,
            severity TEXT DEFAULT 'Medium',
            status TEXT DEFAULT 'Reported',
            ai_analysis TEXT,
            latitude REAL,
            longitude REAL,
            image_filename TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add image column to existing databases without deleting records
    columns = [
        row["name"]
        for row in connection.execute(
            "PRAGMA table_info(incidents)"
        ).fetchall()
    ]

    if "image_filename" not in columns:
        connection.execute("""
            ALTER TABLE incidents
            ADD COLUMN image_filename TEXT
        """)
    # Add reviewer-related columns to existing incidents table
    review_columns = {
        "assigned_reviewer_id": "INTEGER",
        "reviewed_by": "INTEGER",
        "reviewed_at": "TIMESTAMP",
        "review_notes": "TEXT"
    }

    for column, data_type in review_columns.items():
        if column not in columns:
            connection.execute(f"""
                ALTER TABLE incidents
                ADD COLUMN {column} {data_type}
            """)
    # Add tracking ID column
    current_columns = [
        row["name"]
        for row in connection.execute(
            "PRAGMA table_info(incidents)"
        ).fetchall()
    ]

    if "tracking_id" not in current_columns:
        connection.execute("""
            ALTER TABLE incidents
            ADD COLUMN tracking_id TEXT
        """)

    # Generate tracking IDs for older reports
    connection.execute("""
        UPDATE incidents
        SET tracking_id = 'LB-' || upper(hex(randomblob(8)))
        WHERE tracking_id IS NULL
    """)

    # Ensure tracking IDs are unique
    connection.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_incidents_tracking_id
        ON incidents(tracking_id)
    """)
    # Admin and Reviewer accounts
    connection.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'reviewer')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Track actions performed on emergency reports
    connection.execute("""
        CREATE TABLE IF NOT EXISTS review_activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            incident_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            action TEXT NOT NULL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.commit()
    connection.close()


def save_incident(
    district,
    incident_type,
    description,
    severity,
    ai_analysis=None,
    latitude=None,
    longitude=None,
    image_filename=None
):
    tracking_id = "LB-" + uuid.uuid4().hex[:12].upper()
    connection = get_connection()

    cursor = connection.execute("""
        INSERT INTO incidents (
            district,
            incident_type,
            description,
            severity,
            ai_analysis,
            latitude,
            longitude,
            image_filename,
            tracking_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        district,
        incident_type,
        description,
        severity,
        ai_analysis,
        latitude,
        longitude,
        image_filename,
        tracking_id
    ))

    connection.commit()

    incident_id = cursor.lastrowid

    connection.close()

    return incident_id, tracking_id


def update_incident_status(incident_id, status):

    connection = get_connection()

    cursor = connection.execute("""
        UPDATE incidents
        SET status = ?
        WHERE id = ?
    """, (status, incident_id))

    connection.commit()

    updated = cursor.rowcount > 0

    connection.close()

    return updated