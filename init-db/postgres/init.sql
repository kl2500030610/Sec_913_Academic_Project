-- PostgreSQL Initialization Script
-- PS-22: Discussion Forum

-- Drop tables if they exist to start fresh
DROP TABLE IF EXISTS posts CASCADE;
DROP TABLE IF EXISTS categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Create Users Table (1NF, 2NF, 3NF compliant)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create Categories Table (1NF, 2NF, 3NF compliant)
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create Posts Table (1NF, 2NF, 3NF compliant)
CREATE TABLE posts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    likes_count INTEGER DEFAULT 0,
    views_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for optimal join performance on Foreign Keys
CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_posts_category_id ON posts(category_id);

-- Seed Default Users
-- All default passwords are 'password123'
-- Hash is generated using standard BCrypt
INSERT INTO users (username, email, password_hash) VALUES
('admin', 'admin@forum.com', '$2a$10$wRtmL7XGf0q5mB8gL/aE/u.C0v7tL/UjOWhm8/hK2iH0x76Wn6/jW'),
('db_expert', 'db@forum.com', '$2a$10$wRtmL7XGf0q5mB8gL/aE/u.C0v7tL/UjOWhm8/hK2iH0x76Wn6/jW'),
('cloud_guru', 'cloud@forum.com', '$2a$10$wRtmL7XGf0q5mB8gL/aE/u.C0v7tL/UjOWhm8/hK2iH0x76Wn6/jW'),
('frontend_ninja', 'frontend@forum.com', '$2a$10$wRtmL7XGf0q5mB8gL/aE/u.C0v7tL/UjOWhm8/hK2iH0x76Wn6/jW');

-- Seed Default Categories
INSERT INTO categories (name, description) VALUES
('General Discussion', 'General topics, announcements, and friendly chats.'),
('Database Systems & Design', 'Relational databases, SQL, NoSQL, normalization, and design patterns.'),
('Cloud Computing & DevOps', 'Docker, Kubernetes, AWS, GCP, serverless, and deployment pipeline discussions.'),
('Web Development & Frontend', 'React, Vue, Vite, CSS design, semantic HTML, and JS optimizations.'),
('AI & Machine Learning', 'Vector embeddings, LLMs, neural networks, and semantic search discussions.');

-- Seed Default Posts
INSERT INTO posts (user_id, category_id, title, content, likes_count, views_count) VALUES
-- Database Systems
(2, 2, 'Introduction to Normalization in Relational Databases', 'Normalization is the process of structuring a relational database in accordance with a series of normal forms to reduce data redundancy and improve data integrity. It was first proposed by Edgar F. Codd as part of the relational model. We decompose tables to eliminate anomalies.', 12, 120),
(2, 2, 'Understanding Third Normal Form (3NF) and Transitive Dependencies', 'A relation is in 3NF if it is in 2NF and there is no transitive dependency of non-prime attributes on the primary key. In simpler terms: Every non-key attribute must depend on the key, the whole key, and nothing but the key. This avoids redundancy and insertion/deletion anomalies.', 8, 85),

-- Cloud Computing
(3, 3, 'Kubernetes vs. Docker Swarm: Orchestration in 2026', 'While Docker Swarm is simple and easy to deploy for small services, Kubernetes (K8s) remains the de facto standard for enterprise container orchestration. It offers autoscaling, self-healing, rolling updates, and sophisticated configurations for ingress and service meshes.', 15, 142),
(3, 3, 'The Rise of Serverless Architectures', 'Serverless computing allows developers to build and run applications without thinking about servers. Cloud providers manage the infrastructure, executing code in response to events and scaling automatically from zero to millions of requests.', 6, 50),

-- Frontend
(4, 4, 'Getting Started with React and Custom CSS Variables', 'Creating a modern dark/light theme using CSS Custom Properties (variables) allows dynamic runtime styling. Combined with React state, you can toggle themes or create custom glowing borders and animations. This avoids heavy Tailwind CSS requirements and remains vanilla.', 22, 210),

-- AI & Vector Search
(1, 5, 'Why Vector Search is Revolutionizing Information Retrieval', 'Traditional keyword search fails when users use synonyms or query by semantic intent. Vector search converts documents into dense embeddings and retrieves them using distance metrics like cosine similarity. This captures the true semantic meaning of the text.', 31, 350);
