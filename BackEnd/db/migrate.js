import "dotenv/config";
import { pathToFileURL } from "url";
import db from "./db.config.js";

export async function runMigrations({ closePool = false } = {}) {
  try {
    console.log("Running database migrations...");

    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NULL,
        avatar_url VARCHAR(512) NULL,
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS oauth_accounts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        provider ENUM('google', 'github') NOT NULL,
        provider_user_id VARCHAR(255) NOT NULL,
        provider_email VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_provider_account (provider, provider_user_id),
        INDEX idx_oauth_user_id (user_id),
        CONSTRAINT fk_oauth_accounts_user
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NULL,
        role ENUM('user', 'assistant') NOT NULL,
        content TEXT NOT NULL,
        token_count INT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_conversations_user_id (user_id, id),
        CONSTRAINT fk_conversations_user
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Ensure existing conversations table has user_id column (preserves existing rows)
    const [columns] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'conversations'
         AND COLUMN_NAME = 'user_id'`,
    );

    if (columns.length === 0) {
      await db.query(`
        ALTER TABLE conversations
        ADD COLUMN user_id BIGINT UNSIGNED NULL AFTER id
      `);
      console.log("Added user_id column to conversations.");
    }

    const [indexes] = await db.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'conversations'
         AND INDEX_NAME = 'idx_conversations_user_id'`,
    );

    if (indexes.length === 0) {
      await db.query(`
        ALTER TABLE conversations
        ADD INDEX idx_conversations_user_id (user_id, id)
      `);
      console.log("Added idx_conversations_user_id index.");
    }

    const [fks] = await db.query(
      `SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'conversations'
         AND CONSTRAINT_NAME = 'fk_conversations_user'
         AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    );

    if (fks.length === 0) {
      await db.query(`
        ALTER TABLE conversations
        ADD CONSTRAINT fk_conversations_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      `);
      console.log("Added fk_conversations_user foreign key.");
    }

    console.log("Migrations completed successfully!");
  } finally {
    if (closePool) {
      await db.end();
    }
  }
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runMigrations({ closePool: true }).catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  });
}
