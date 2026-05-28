import React, { useState, useEffect, useRef } from 'react';

// Setup dynamic gateway URL connection
const API_BASE = window.location.hostname === 'localhost'
  ? 'http://localhost:8000/api/v1'
  : `${window.location.protocol}//${window.location.hostname}:8000/api/v1`;

export default function App() {
  // Authentication State
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => {
    return localStorage.getItem('token') || null;
  });

  // Views & Routing State
  const [view, setView] = useState('dashboard'); // 'dashboard', 'post-detail', 'logs'
  const [activePostId, setActivePostId] = useState(null);
  
  // Data State
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  
  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  // Detailed Post & Comment Tree State
  const [activePost, setActivePost] = useState(null);
  const [commentsTree, setCommentsTree] = useState([]);
  const [newCommentText, setNewCommentText] = useState('');

  // Activity Monitor Logs State
  const [activityLogs, setActivityLogs] = useState([]);
  const [autoRefreshLogs, setAutoRefreshLogs] = useState(false);

  // Modals & UI States
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login', 'register'
  const [showPostModal, setShowPostModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Admin User CRUD States
  const [usersList, setUsersList] = useState([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null); // null = Create, user object = Edit
  const [userModalUsername, setUserModalUsername] = useState('');
  const [userModalEmail, setUserModalEmail] = useState('');
  const [userModalPassword, setUserModalPassword] = useState('');

  // Ref for log polling timer
  const logsIntervalRef = useRef(null);

  // Form Fields State
  const [authUsername, setAuthUsername] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostCategoryId, setNewPostCategoryId] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  // -----------------------------------------------------------------
  // 1. Initial Load & Side Effects
  // -----------------------------------------------------------------
  useEffect(() => {
    fetchCategories();
    fetchPosts();
  }, []);

  // Sync logs polling
  useEffect(() => {
    if (view === 'logs') {
      fetchActivityLogs();
      if (autoRefreshLogs) {
        logsIntervalRef.current = setInterval(fetchActivityLogs, 3000);
      }
    } else {
      if (logsIntervalRef.current) {
        clearInterval(logsIntervalRef.current);
      }
    }
    return () => {
      if (logsIntervalRef.current) {
        clearInterval(logsIntervalRef.current);
      }
    };
  }, [view, autoRefreshLogs]);

  // Fetch comments when viewing a post in detail
  useEffect(() => {
    if (view === 'post-detail' && activePostId) {
      fetchPostDetail(activePostId);
      fetchComments(activePostId);
    }
  }, [view, activePostId]);

  // Fetch users list when in users-admin view
  useEffect(() => {
    if (view === 'users-admin') {
      fetchUsersList();
    }
  }, [view]);

  // -----------------------------------------------------------------
  // 2. Fetch Data APIs
  // -----------------------------------------------------------------
  const fetchCategories = async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/categories`);
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (err) {
      console.error("Error loading categories:", err);
    }
  };

  const fetchPosts = async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/posts`);
      if (res.ok) {
        const data = await res.json();
        setPosts(data);
      }
    } catch (err) {
      console.error("Error loading posts:", err);
    }
  };

  const fetchPostDetail = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/sql/posts/${id}`);
      if (res.ok) {
        const data = await res.json();
        setActivePost(data);
        // Refresh local post count / views immediately
        setPosts(prev => prev.map(p => p.id === id ? data : p));
      }
    } catch (err) {
      console.error("Error loading post detail:", err);
    }
  };

  const fetchComments = async (postId) => {
    try {
      const res = await fetch(`${API_BASE}/nosql/comments/post/${postId}`);
      if (res.ok) {
        const data = await res.json();
        setCommentsTree(data);
      }
    } catch (err) {
      console.error("Error loading comments:", err);
    }
  };

  const fetchActivityLogs = async () => {
    try {
      const res = await fetch(`${API_BASE}/nosql/logs`);
      if (res.ok) {
        const data = await res.json();
        setActivityLogs(data);
      }
    } catch (err) {
      console.error("Error loading logs:", err);
    }
  };

  const fetchUsersList = async () => {
    try {
      const res = await fetch(`${API_BASE}/sql/users`);
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (err) {
      console.error("Error loading users:", err);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (userId === user.id) {
      alert("You cannot delete your own logged-in admin account!");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this user? This will also remove their posts.")) return;
    try {
      const res = await fetch(`${API_BASE}/sql/users/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchUsersList();
        await logEvent(user.id, 'DELETE_USER', userId.toString());
      } else {
        const text = await res.text();
        alert(text || "Failed to delete user");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUserModalSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const isEdit = selectedUser !== null;
    const url = isEdit 
      ? `${API_BASE}/sql/users/${selectedUser.id}` 
      : `${API_BASE}/sql/users/register`;
    const method = isEdit ? 'PUT' : 'POST';

    const payload = {
      username: userModalUsername,
      email: userModalEmail,
      password: userModalPassword
    };

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const txt = await res.text();
        setErrorMsg(txt || "Failed to save user");
        return;
      }

      await fetchUsersList();
      await logEvent(user.id, isEdit ? 'UPDATE_USER' : 'REGISTER', userModalUsername);
      setSuccessMsg(isEdit ? "User updated successfully!" : "User created successfully!");
      setTimeout(() => {
        setShowUserModal(false);
        clearUserModalFields();
      }, 1000);
    } catch (err) {
      setErrorMsg("Failed to connect to users server.");
    }
  };

  const openUserModal = (userObj = null) => {
    setSelectedUser(userObj);
    if (userObj) {
      setUserModalUsername(userObj.username);
      setUserModalEmail(userObj.email);
      setUserModalPassword(''); // Keep blank to not modify password
    } else {
      setUserModalUsername('');
      setUserModalEmail('');
      setUserModalPassword('');
    }
    setErrorMsg('');
    setSuccessMsg('');
    setShowUserModal(true);
  };

  const clearUserModalFields = () => {
    setSelectedUser(null);
    setUserModalUsername('');
    setUserModalEmail('');
    setUserModalPassword('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  // -----------------------------------------------------------------
  // 3. User Authentication Methods
  // -----------------------------------------------------------------
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const endpoint = authMode === 'register' ? 'register' : 'login';
    const payload = authMode === 'register'
      ? { username: authUsername, email: authEmail, password: authPassword }
      : { username: authUsername, password: authPassword };

    try {
      const res = await fetch(`${API_BASE}/sql/users/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const txt = await res.text();
        setErrorMsg(txt || "Authentication failed");
        return;
      }

      const data = await res.json();
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      localStorage.setItem('token', data.token);

      // Audit user login/registration in MongoDB activity logs
      await logEvent(data.user.id, authMode.toUpperCase(), data.user.id.toString());

      setSuccessMsg(`Welcome, ${data.user.username}!`);
      setTimeout(() => {
        setShowAuthModal(false);
        clearAuthForms();
      }, 1000);
    } catch (err) {
      setErrorMsg("Unable to connect to authentication server.");
    }
  };

  const handleLogout = async () => {
    if (user) {
      await logEvent(user.id, 'LOGIN', 'LOGOUT');
    }
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    setView('dashboard');
  };

  const clearAuthForms = () => {
    setAuthUsername('');
    setAuthEmail('');
    setAuthPassword('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  // Helper to log user events directly to Mongo layer
  const logEvent = async (userId, action, targetId) => {
    try {
      await fetch(`${API_BASE}/nosql/logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action, target_id: targetId })
      });
    } catch (err) {
      console.warn("Could not record activity log:", err);
    }
  };

  // -----------------------------------------------------------------
  // 4. Custom Business Actions (Likes, Creates)
  // -----------------------------------------------------------------
  const handleLikePost = async (e, postId) => {
    e.stopPropagation(); // Avoid opening post when clicking like on dashboard
    try {
      const res = await fetch(`${API_BASE}/sql/posts/${postId}/like`, { method: 'PUT' });
      if (res.ok) {
        const updatedPost = await res.json();
        setPosts(prev => prev.map(p => p.id === postId ? updatedPost : p));
        if (activePost && activePost.id === postId) {
          setActivePost(updatedPost);
        }
        if (user) {
          await logEvent(user.id, 'LIKE_POST', postId.toString());
        } else {
          await logEvent(null, 'LIKE_POST', postId.toString());
        }
      }
    } catch (err) {
      console.error("Error liking post:", err);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName) return;

    try {
      const res = await fetch(`${API_BASE}/sql/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCategoryName, description: newCategoryDesc })
      });

      if (!res.ok) {
        const text = await res.text();
        alert(text || "Failed to create category");
        return;
      }

      await fetchCategories();
      setShowCategoryModal(false);
      setNewCategoryName('');
      setNewCategoryDesc('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Please login first to submit discussions.");
      return;
    }
    if (!newPostTitle || !newPostContent || !newPostCategoryId) {
      alert("Please enter all fields");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/sql/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          categoryId: parseInt(newPostCategoryId),
          title: newPostTitle,
          content: newPostContent
        })
      });

      if (!res.ok) {
        alert("Failed to submit discussion");
        return;
      }

      const created = await res.json();
      setPosts(prev => [created, ...prev]);
      
      // Log event
      await logEvent(user.id, 'CREATE_POST', created.id.toString());

      setShowPostModal(false);
      setNewPostTitle('');
      setNewPostContent('');
      setNewPostCategoryId('');
    } catch (err) {
      console.error(err);
    }
  };

  // -----------------------------------------------------------------
  // 5. Comments & Reply Management
  // -----------------------------------------------------------------
  const handleSubmitRootComment = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Login is required to comment on posts.");
      return;
    }
    if (!newCommentText.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/nosql/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: activePostId,
          user_id: user.id,
          username: user.username,
          content: newCommentText,
          parent_comment_id: null
        })
      });

      if (res.ok) {
        setNewCommentText('');
        fetchComments(activePostId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleReplySubmit = async (parentCommentId, text) => {
    if (!user) {
      alert("Login is required to reply.");
      return;
    }
    if (!text.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/nosql/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: activePostId,
          user_id: user.id,
          username: user.username,
          content: text,
          parent_comment_id: parentCommentId
        })
      });

      if (res.ok) {
        fetchComments(activePostId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Recursive Comment Node Component
  const CommentNode = ({ comment }) => {
    const [showReplyForm, setShowReplyForm] = useState(false);
    const [replyText, setReplyText] = useState('');

    const onSubmit = (e) => {
      e.preventDefault();
      handleReplySubmit(comment._id, replyText);
      setReplyText('');
      setShowReplyForm(false);
    };

    return (
      <div className="comment-card">
        <div className="comment-header">
          <span className="comment-author">@{comment.username}</span>
          <span className="comment-time">{new Date(comment.created_at).toLocaleString()}</span>
        </div>
        <div className="comment-body">{comment.content}</div>
        <div className="comment-actions">
          <button className="comment-action-btn" onClick={() => setShowReplyForm(!showReplyForm)}>
            Reply
          </button>
        </div>

        {showReplyForm && (
          <form onSubmit={onSubmit} style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              className="form-input"
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
              placeholder={`Reply to @${comment.username}...`}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              autoFocus
              required
            />
            <button type="submit" className="glowing-btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
              Post
            </button>
          </form>
        )}

        {comment.replies && comment.replies.length > 0 && (
          <div className="comment-replies">
            {comment.replies.map(reply => (
              <CommentNode key={reply._id} comment={reply} />
            ))}
          </div>
        )}
      </div>
    );
  };

  // -----------------------------------------------------------------
  // 6. Semantic Vector Search Execution
  // -----------------------------------------------------------------
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setIsSearching(false);
      setSearchResults([]);
      return;
    }

    try {
      const url = `${API_BASE}/nosql/search?query=${encodeURIComponent(searchQuery)}${user ? `&userId=${user.id}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
        setIsSearching(true);
        setView('dashboard'); // Re-direct back to dashboard to display results
      } else {
        alert("Search engine error");
      }
    } catch (err) {
      console.error("Vector search query failed:", err);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setIsSearching(false);
    setSearchResults([]);
  };

  // Filter posts depending on Category selection and Vector search results
  const getDisplayedPosts = () => {
    if (isSearching) {
      // Map results back to posts or display them directly
      // Since results already contain title, content, and postId, we can use the posts data to supplement details like author / counts
      return searchResults.map(result => {
        const matchingPost = posts.find(p => p.id === result.postId);
        return matchingPost ? { ...matchingPost, similarity: result.similarity } : {
          id: result.postId,
          title: result.title,
          content: result.content,
          similarity: result.similarity,
          user: { username: "unknown" },
          category: { name: "Search Result" },
          likesCount: 0,
          viewsCount: 0,
          createdAt: new Date().toISOString()
        };
      });
    }

    if (activeCategoryId) {
      return posts.filter(post => post.category && post.category.id === activeCategoryId);
    }

    return posts;
  };

  // Calculate post counts per category for sidebar counters
  const getCategoryPostCount = (catId) => {
    return posts.filter(p => p.category && p.category.id === catId).length;
  };

  return (
    <div className="layout-container">
      {/* HEADER SECTION */}
      <header className="header">
        <div className="header-brand" onClick={() => { handleClearSearch(); setView('dashboard'); }} style={{ cursor: 'pointer' }}>
          🪐 DevVerse <span className="header-brand-sub">Semantic Engine</span>
        </div>

        {/* Semantic vector search form */}
        <form className="search-container" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="search-input"
            placeholder="Search discussions semantically... (e.g. cloud hosting)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <span className="search-icon">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </span>
          {isSearching && (
            <button
              type="button"
              onClick={handleClearSearch}
              style={{
                position: 'absolute',
                right: '0.8rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--accent-purple)',
                cursor: 'pointer',
                fontWeight: '600'
              }}
            >
              Clear
            </button>
          )}
        </form>

        {/* Authentication & Monitor Toggles */}
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {user && user.username === 'admin' && (
            <button
              className={`secondary-btn ${view === 'users-admin' ? 'active' : ''}`}
              onClick={() => { handleClearSearch(); setView(view === 'users-admin' ? 'dashboard' : 'users-admin'); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                borderColor: view === 'users-admin' ? 'var(--accent-cyan)' : 'var(--border-color)',
                color: view === 'users-admin' ? 'var(--text-primary)' : 'var(--text-secondary)'
              }}
            >
              👥 Manage Users
            </button>
          )}

          <button
            className={`secondary-btn ${view === 'logs' ? 'active' : ''}`}
            onClick={() => { handleClearSearch(); setView(view === 'logs' ? 'dashboard' : 'logs'); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              borderColor: view === 'logs' ? 'var(--accent-purple)' : 'var(--border-color)',
              color: view === 'logs' ? 'var(--text-primary)' : 'var(--text-secondary)'
            }}
          >
            📊 Activity Monitor
          </button>

          {user ? (
            <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
              <span style={{ color: 'var(--accent-cyan)', fontWeight: '500' }}>
                👤 @{user.username}
              </span>
              <button className="secondary-btn" onClick={handleLogout} style={{ padding: '0.4rem 1rem' }}>
                Sign Out
              </button>
            </div>
          ) : (
            <button className="glowing-btn" onClick={() => { setAuthMode('login'); setShowAuthModal(true); }}>
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="main-content">
        {/* SIDEBAR CATEGORIES */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="glass-card animate-fade">
            <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              Categories
            </h3>
            <div className="category-sidebar">
              <button
                className={`category-item ${activeCategoryId === null && !isSearching ? 'active' : ''}`}
                onClick={() => { handleClearSearch(); setActiveCategoryId(null); setView('dashboard'); }}
              >
                <span>🌍 All Topics</span>
                <span className="category-count">{posts.length}</span>
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  className={`category-item ${activeCategoryId === cat.id && !isSearching ? 'active' : ''}`}
                  onClick={() => { handleClearSearch(); setActiveCategoryId(cat.id); setView('dashboard'); }}
                >
                  <span>📁 {cat.name}</span>
                  <span className="category-count">{getCategoryPostCount(cat.id)}</span>
                </button>
              ))}
            </div>

            <button
              className="secondary-btn"
              onClick={() => setShowCategoryModal(true)}
              style={{ width: '100%', marginTop: '1rem', fontSize: '0.85rem', padding: '0.5rem' }}
            >
              + Create Category
            </button>
          </div>

          {/* User Call to Action Card */}
          <div className="glass-card animate-fade" style={{ background: 'var(--accent-purple-glow)', borderColor: 'hsla(270, 85%, 65%, 0.3)' }}>
            <h4 style={{ marginBottom: '0.5rem', fontFamily: 'var(--font-header)' }}>Start a Thread</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Join the dev community. Post a question or share knowledge.
            </p>
            <button
              className="glowing-btn"
              onClick={() => {
                if (!user) {
                  setAuthMode('login');
                  setShowAuthModal(true);
                } else {
                  setShowPostModal(true);
                }
              }}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              ✍️ Write Discussion
            </button>
          </div>
        </aside>

        {/* CENTRAL VIEW AREA */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* VIEW: DASHBOARD (POSTS LIST) */}
          {view === 'dashboard' && (
            <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h1 style={{ fontSize: '1.6rem', color: 'var(--text-primary)' }}>
                  {isSearching 
                    ? `🔍 Semantic Search Results for "${searchQuery}"`
                    : activeCategoryId 
                      ? `📁 ${categories.find(c => c.id === activeCategoryId)?.name || 'Category'}`
                      : '🌍 Latest Discussions'
                  }
                </h1>
                {isSearching && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)' }}>
                    Vector matches ranked by cosine similarity
                  </span>
                )}
              </div>

              {getDisplayedPosts().length === 0 ? (
                <div className="glass-card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  🌌 No threads found here. Be the first to start a conversation!
                </div>
              ) : (
                <div className="posts-grid">
                  {getDisplayedPosts().map(post => (
                    <article
                      key={post.id}
                      className="glass-card post-card"
                      onClick={() => { setActivePostId(post.id); setView('post-detail'); }}
                      style={{ cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <h2 className="post-card-title">{post.title}</h2>
                        {post.similarity !== undefined && (
                          <span 
                            style={{ 
                              background: 'var(--accent-cyan-glow)', 
                              color: 'var(--accent-cyan)',
                              padding: '0.2rem 0.6rem',
                              borderRadius: '12px',
                              fontSize: '0.75rem',
                              fontWeight: '600',
                              border: '1px solid hsla(190, 90%, 55%, 0.3)'
                            }}
                          >
                            Score: {(post.similarity * 100).toFixed(1)}%
                          </span>
                        )}
                      </div>

                      <div className="post-meta">
                        <span className="post-tag">
                          {post.category ? post.category.name : 'Uncategorized'}
                        </span>
                        <span className="post-meta-item">
                          ✍️ @{post.user ? post.user.username : 'author'}
                        </span>
                        <span className="post-meta-item">
                          🕒 {new Date(post.createdAt || post.created_at).toLocaleDateString()}
                        </span>
                      </div>

                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1rem' }}>
                        {post.content.length > 200 ? `${post.content.substring(0, 200)}...` : post.content}
                      </p>

                      <div className="post-actions-panel">
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <button
                            onClick={(e) => handleLikePost(e, post.id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-secondary)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              transition: 'var(--transition-fast)'
                            }}
                            className="like-btn"
                          >
                            💖 <span style={{ color: 'var(--text-primary)', fontWeight: '600' }}>{post.likesCount || 0}</span>
                          </button>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            👁️ <span>{post.viewsCount || 0}</span>
                          </span>
                        </div>
                        <span style={{ color: 'var(--accent-purple)', fontSize: '0.85rem', fontWeight: '500' }}>
                          View Thread &rarr;
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW: POST DETAILS WITH MONGO TREE COMMENTS */}
          {view === 'post-detail' && activePost && (
            <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <button
                className="secondary-btn"
                onClick={() => setView('dashboard')}
                style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
              >
                &larr; Back to Dashboard
              </button>

              <article className="glass-card" style={{ padding: '2rem' }}>
                <div className="post-meta" style={{ marginBottom: '1rem' }}>
                  <span className="post-tag" style={{ background: 'var(--accent-purple-glow)', color: 'var(--accent-purple)', borderColor: 'var(--accent-purple)' }}>
                    {activePost.category?.name}
                  </span>
                  <span>✍️ Posted by @{activePost.user?.username}</span>
                  <span>🕒 {new Date(activePost.createdAt).toLocaleString()}</span>
                </div>

                <h1 style={{ fontSize: '2rem', marginBottom: '1.5rem', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.8rem' }}>
                  {activePost.title}
                </h1>

                <p style={{ color: 'var(--text-primary)', fontSize: '1.05rem', lineHeight: '1.7', whiteSpace: 'pre-wrap' }}>
                  {activePost.content}
                </p>

                <div style={{ display: 'flex', gap: '1.5rem', marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  <button
                    className="secondary-btn"
                    onClick={(e) => handleLikePost(e, activePost.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', borderColor: 'var(--accent-purple-glow)' }}
                  >
                    💖 Upvote thread ({activePost.likesCount})
                  </button>
                  <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    👁️ {activePost.viewsCount} views
                  </span>
                </div>
              </article>

              {/* COMMENTS SECTION */}
              <div className="glass-card">
                <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                  Discussions ({commentsTree.length} Threads)
                </h3>

                {commentsTree.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', padding: '1.5rem 0', textAlign: 'center' }}>
                    No comments yet. Share your thoughts below!
                  </p>
                ) : (
                  <div className="comment-container">
                    {commentsTree.map(comment => (
                      <CommentNode key={comment._id} comment={comment} />
                    ))}
                  </div>
                )}

                {/* Submitting top-level comments */}
                <form onSubmit={handleSubmitRootComment} style={{ marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <div className="form-group">
                    <label className="form-label">Add a comment</label>
                    {user ? (
                      <textarea
                        rows="3"
                        className="form-input"
                        placeholder="Share your thoughts or answer questions..."
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        required
                      />
                    ) : (
                      <div className="form-input" style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                        Please <span style={{ color: 'var(--accent-purple)', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => { setAuthMode('login'); setShowAuthModal(true); }}>login</span> to participate in the discussion.
                      </div>
                    )}
                  </div>
                  {user && (
                    <button type="submit" className="glowing-btn">
                      Submit Comment
                    </button>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* VIEW: LOGS MONITOR (MONGODB ACTIVITY LOGS) */}
          {view === 'logs' && (
            <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h1 style={{ fontSize: '1.6rem', color: 'var(--text-primary)' }}>
                    📊 MongoDB Live Activity Monitor
                  </h1>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    Audit stream rendering live records in MongoDB.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={autoRefreshLogs}
                      onChange={(e) => setAutoRefreshLogs(e.target.checked)}
                      style={{ accentColor: 'var(--accent-purple)' }}
                    />
                    Auto-Refresh (3s)
                  </label>
                  <button className="secondary-btn" onClick={fetchActivityLogs} style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                    🔄 Refresh
                  </button>
                </div>
              </div>

              <div className="logs-table-container">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>User</th>
                      <th>Operation</th>
                      <th>Target ID / Query</th>
                      <th>IP Address</th>
                      <th>Client (User-Agent)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLogs.map((log) => (
                      <tr key={log._id}>
                        <td>{new Date(log.timestamp).toLocaleTimeString()}</td>
                        <td>
                          <span style={{ color: log.user_id ? 'var(--accent-cyan)' : 'var(--text-muted)' }}>
                            {log.user_id ? `UserID: ${log.user_id}` : 'Guest User'}
                          </span>
                        </td>
                        <td>
                          <span className={`log-badge ${log.action.toLowerCase().split('_')[0]}`}>
                            {log.action}
                          </span>
                        </td>
                        <td>
                          <code style={{ background: 'var(--bg-main)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                            {log.target_id || '-'}
                          </code>
                        </td>
                        <td>{log.ip_address}</td>
                        <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.user_agent}>
                          {log.user_agent}
                        </td>
                      </tr>
                    ))}
                    {activityLogs.length === 0 && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                          No activity records synced yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW: USERS MANAGEMENT PANEL (SQL LAYERS CRUD) */}
          {view === 'users-admin' && (
            <div className="animate-slide" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h1 style={{ fontSize: '1.6rem', color: 'var(--text-primary)' }}>
                    👥 User Accounts Directory
                  </h1>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                    Create, update, or remove credentials in the PostgreSQL server.
                  </p>
                </div>
                <button className="glowing-btn" onClick={() => openUserModal(null)}>
                  + Add User Account
                </button>
              </div>

              <div className="logs-table-container">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Username</th>
                      <th>Email Address</th>
                      <th>Created Date</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersList.map((usr) => (
                      <tr key={usr.id}>
                        <td>{usr.id}</td>
                        <td style={{ color: 'var(--accent-cyan)', fontWeight: '600' }}>@{usr.username}</td>
                        <td>{usr.email}</td>
                        <td>{new Date(usr.createdAt || usr.created_at || Date.now()).toLocaleDateString()}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button 
                            className="secondary-btn" 
                            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', marginRight: '0.5rem', borderColor: 'var(--accent-cyan)' }}
                            onClick={() => openUserModal(usr)}
                          >
                            Edit
                          </button>
                          <button 
                            className="secondary-btn" 
                            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', borderColor: 'var(--error)', color: 'var(--error)' }}
                            onClick={() => handleDeleteUser(usr.id)}
                            disabled={usr.username === 'admin'}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {usersList.length === 0 && (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                          No users registered.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </section>
      </main>

      {/* MODAL: AUTHENTICATION (LOGIN / REGISTER) */}
      {showAuthModal && (
        <div className="modal-overlay" onClick={() => setShowAuthModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.5rem', textAlign: 'center', fontFamily: 'var(--font-header)' }}>
              {authMode === 'login' ? '🔐 Sign In to DevVerse' : '🚀 Create a New Account'}
            </h2>

            {errorMsg && (
              <div style={{ background: 'rgba(255, 100, 100, 0.15)', color: 'var(--error)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', border: '1px solid rgba(255,100,100,0.3)' }}>
                ⚠️ {errorMsg}
              </div>
            )}
            {successMsg && (
              <div style={{ background: 'rgba(100, 255, 100, 0.15)', color: 'var(--success)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', border: '1px solid rgba(100,255,100,0.3)' }}>
                ✅ {successMsg}
              </div>
            )}

            <form onSubmit={handleAuthSubmit}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. dev_ninja"
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  required
                />
              </div>

              {authMode === 'register' && (
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="e.g. email@domain.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="glowing-btn" style={{ width: '100%', justifyContent: 'center', marginTop: '1.5rem' }}>
                {authMode === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {authMode === 'login' ? (
                <>
                  New to DevVerse?{' '}
                  <span
                    style={{ color: 'var(--accent-purple)', cursor: 'pointer', textDecoration: 'underline' }}
                    onClick={() => { setAuthMode('register'); setErrorMsg(''); }}
                  >
                    Create an account
                  </span>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <span
                    style={{ color: 'var(--accent-purple)', cursor: 'pointer', textDecoration: 'underline' }}
                    onClick={() => { setAuthMode('login'); setErrorMsg(''); }}
                  >
                    Log In
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE CATEGORY */}
      {showCategoryModal && (
        <div className="modal-overlay" onClick={() => setShowCategoryModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.4rem', fontFamily: 'var(--font-header)' }}>
              📁 Create Category
            </h2>
            <form onSubmit={handleCreateCategory}>
              <div className="form-group">
                <label className="form-label">Category Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Distributed Systems"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  rows="3"
                  placeholder="Summarize the topics discussed in this category..."
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowCategoryModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="glowing-btn">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE POST */}
      {showPostModal && (
        <div className="modal-overlay" onClick={() => setShowPostModal(false)}>
          <div className="modal-content" style={{ width: '600px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.4rem', fontFamily: 'var(--font-header)' }}>
              ✍️ Write Discussion Post
            </h2>
            <form onSubmit={handleCreatePost}>
              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  className="form-input"
                  value={newPostCategoryId}
                  onChange={(e) => setNewPostCategoryId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Category --</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Discussion Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="State your question or topic clearly..."
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Content Body</label>
                <textarea
                  className="form-input"
                  rows="6"
                  placeholder="Provide background context, logs, code, or details..."
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="secondary-btn" onClick={() => setShowPostModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="glowing-btn">
                  Publish Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN MANAGE USER ACCOUNT (CREATE / EDIT) */}
      {showUserModal && (
        <div className="modal-overlay" onClick={() => { setShowUserModal(false); clearUserModalFields(); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.4rem', fontFamily: 'var(--font-header)' }}>
              {selectedUser ? `✏️ Edit User @${selectedUser.username}` : '👤 Create User Account'}
            </h2>

            {errorMsg && (
              <div style={{ background: 'rgba(255, 100, 100, 0.15)', color: 'var(--error)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', border: '1px solid rgba(255,100,100,0.3)' }}>
                ⚠️ {errorMsg}
              </div>
            )}
            {successMsg && (
              <div style={{ background: 'rgba(100, 255, 100, 0.15)', color: 'var(--success)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.9rem', border: '1px solid rgba(100,255,100,0.3)' }}>
                ✅ {successMsg}
              </div>
            )}

            <form onSubmit={handleUserModalSubmit}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. dev_ninja"
                  value={userModalUsername}
                  onChange={(e) => setUserModalUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="e.g. email@domain.com"
                  value={userModalEmail}
                  onChange={(e) => setUserModalEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Password {selectedUser && <span style={{ color: 'var(--text-muted)' }}>(Leave blank to keep current)</span>}
                </label>
                <input
                  type="password"
                  className="form-input"
                  placeholder={selectedUser ? "••••••••" : "At least 6 characters"}
                  value={userModalPassword}
                  onChange={(e) => setUserModalPassword(e.target.value)}
                  required={!selectedUser}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="secondary-btn" onClick={() => { setShowUserModal(false); clearUserModalFields(); }}>
                  Cancel
                </button>
                <button type="submit" className="glowing-btn">
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
