-- V1__initial_schema.sql
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(200),
    bio TEXT,
    avatar_shape VARCHAR(20) DEFAULT 'circle',
    avatar_color VARCHAR(20) DEFAULT '#00aaff',
    avatar_hat BOOLEAN DEFAULT false,
    avatar_cape BOOLEAN DEFAULT false,
    avatar_glasses BOOLEAN DEFAULT false,
    is_online BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now(),
    last_seen TIMESTAMP WITHOUT TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    bio VARCHAR(200),
    avatar_url VARCHAR(512),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS avatars (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE,
    skin VARCHAR(100),
    hair VARCHAR(100),
    top VARCHAR(100),
    bottom VARCHAR(100),
    shoes VARCHAR(100),
    accessory VARCHAR(100),
    CONSTRAINT fk_avatar_user FOREIGN KEY (user_id) REFERENCES profiles(user_id)
);