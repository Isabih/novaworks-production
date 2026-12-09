CREATE TABLE IF NOT EXISTS it_temporary_passwords (
 user_id CHAR(36) NOT NULL PRIMARY KEY,
 credential_hash VARCHAR(255) NOT NULL,
 expires_at DATETIME NOT NULL,
 consumed_at DATETIME NULL,
 completion_hash CHAR(64) NULL,
 completion_expires_at DATETIME NULL,
 issued_by CHAR(36) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_it_temp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
