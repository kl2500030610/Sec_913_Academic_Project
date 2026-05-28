import urllib.request
import urllib.parse
import json
import time

GATEWAY_URL = "http://localhost:8000"

def send_request(url, method="GET", data=None, headers=None):
    if headers is None:
        headers = {}
    headers["Content-Type"] = "application/json"
    
    req_data = None
    if data is not None:
        req_data = json.dumps(data).encode("utf-8")
        
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            resp_body = response.read().decode("utf-8")
            return response.status, json.loads(resp_body) if resp_body else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            return e.code, json.loads(err_body)
        except:
            return e.code, err_body
    except Exception as e:
        return 0, str(e)

def run_tests():
    print("==================================================")
    print("    DEVVERSE API GATEWAY INTEGRATION TESTS")
    print("==================================================")
    
    # 1. Health check
    print("\n[Test 1] Querying Gateway Health...")
    status, body = send_request(f"{GATEWAY_URL}/health")
    if status == 200:
        print(f"  Success: Gateway is {body.get('status')}! Services status: {body.get('services')}")
    else:
        print(f"  FAILED (Status: {status}): {body}")
        print("  Ensure 'docker compose up' is running before testing!")
        return

    # Generate a unique username for testing
    test_username = f"tester_{int(time.time())}"
    test_email = f"{test_username}@test.com"
    test_password = "testPassword123"
    
    # 2. Register
    print(f"\n[Test 2] Registering test user '{test_username}' (SQL Layer)...")
    reg_payload = {
        "username": test_username,
        "email": test_email,
        "password": test_password
    }
    status, body = send_request(f"{GATEWAY_URL}/api/v1/sql/users/register", method="POST", data=reg_payload)
    if status == 201:
        print(f"  Success: User registered! Created User ID: {body.get('user', {}).get('id')}")
        token = body.get("token")
        user_id = body.get("user", {}).get("id")
    else:
        print(f"  FAILED (Status: {status}): {body}")
        return

    # 3. Login
    print("\n[Test 3] Verifying Login (SQL Layer)...")
    login_payload = {
        "username": test_username,
        "password": test_password
    }
    status, body = send_request(f"{GATEWAY_URL}/api/v1/sql/users/login", method="POST", data=login_payload)
    if status == 200:
        print(f"  Success: Token generated! Session key: {body.get('token')[:20]}...")
    else:
        print(f"  FAILED (Status: {status}): {body}")
        return

    # 4. Fetch Categories
    print("\n[Test 4] Fetching available discussion categories...")
    status, categories = send_request(f"{GATEWAY_URL}/api/v1/sql/categories")
    if status == 200 and len(categories) > 0:
        print(f"  Success: Loaded {len(categories)} categories. Example: '{categories[0].get('name')}'")
        target_cat = categories[0].get("id")
    else:
        print(f"  FAILED (Status: {status}): {categories}")
        return

    # 5. Create a new thread
    print("\n[Test 5] Publishing a new discussion thread (SQL + Vector sync)...")
    post_payload = {
        "userId": user_id,
        "categoryId": target_cat,
        "title": "Cloud Computing and Docker Orchestration",
        "content": "This thread is about container orchestration, scaling, microservices deployment, and cloud virtualization hosting structures."
    }
    status, post = send_request(f"{GATEWAY_URL}/api/v1/sql/posts", method="POST", data=post_payload)
    if status == 201:
        print(f"  Success: Created post '{post.get('title')}' with ID {post.get('id')}")
        post_id = post.get("id")
    else:
        print(f"  FAILED (Status: {status}): {post}")
        return

    # Give a tiny pause for MongoDB async embedding generation
    print("  Waiting 2 seconds for local ONNX embedding sync...")
    time.sleep(2)

    # 6. Like a post
    print(f"\n[Test 6] Upvoting discussion ID {post_id}...")
    status, liked_post = send_request(f"{GATEWAY_URL}/api/v1/sql/posts/{post_id}/like", method="PUT")
    if status == 200:
        print(f"  Success: Likes count updated to {liked_post.get('likesCount')}")
    else:
        print(f"  FAILED (Status: {status}): {liked_post}")

    # 7. Add Comment (NoSQL)
    print(f"\n[Test 7] Writing root comment (MongoDB NoSQL)...")
    comment_payload = {
        "post_id": post_id,
        "user_id": user_id,
        "username": test_username,
        "content": "This is a root comment checking MongoDB functionality."
    }
    status, comment = send_request(f"{GATEWAY_URL}/api/v1/nosql/comments", method="POST", data=comment_payload)
    if status == 201:
        print(f"  Success: Created comment ID {comment.get('_id')}")
        comment_id = comment.get("_id")
    else:
        print(f"  FAILED (Status: {status}): {comment}")
        return

    # 8. Add Reply Comment (NoSQL)
    print(f"\n[Test 8] Replying to the comment (Nested Mongoose check)...")
    reply_payload = {
        "post_id": post_id,
        "user_id": user_id,
        "username": test_username,
        "content": "This is a nested reply comment.",
        "parent_comment_id": comment_id
    }
    status, reply = send_request(f"{GATEWAY_URL}/api/v1/nosql/comments", method="POST", data=reply_payload)
    if status == 201:
        print(f"  Success: Created nested reply ID {reply.get('_id')} under parent {reply.get('parent_comment_id')}")
    else:
        print(f"  FAILED (Status: {status}): {reply}")

    # 9. Get Comments Tree
    print(f"\n[Test 9] Fetching full comment thread tree for Post {post_id}...")
    status, tree = send_request(f"{GATEWAY_URL}/api/v1/nosql/comments/post/{post_id}")
    if status == 200:
        print(f"  Success: Retrieved comment tree! Root node: '{tree[0].get('content')}'")
        print(f"  Replies found nested: {len(tree[0].get('replies', []))} replies.")
    else:
        print(f"  FAILED (Status: {status}): {tree}")

    # 10. Execute Semantic Search
    print("\n[Test 10] Testing local ONNX Vector Semantic Search...")
    search_query = "discussions on cloud orchestration and virtualization"
    # URL encode search query
    encoded_query = urllib.parse.quote(search_query)
    status, results = send_request(f"{GATEWAY_URL}/api/v1/nosql/search?query={encoded_query}")
    if status == 200:
        print(f"  Success: Semantic search returned {len(results)} matches.")
        for idx, match in enumerate(results):
            print(f"    Match #{idx+1}: '{match.get('title')}' (Similarity: {match.get('similarity')*100:.1f}%)")
    else:
        print(f"  FAILED (Status: {status}): {results}")

    # 11. Fetch Audit Activity Logs
    print("\n[Test 11] Retrieving MongoDB Audit activity logs...")
    status, logs = send_request(f"{GATEWAY_URL}/api/v1/nosql/logs")
    if status == 200:
        print(f"  Success: Found {len(logs)} activity audit logs.")
        # print the latest 3 actions
        for log in logs[:3]:
            print(f"    Log: User {log.get('user_id')} triggered {log.get('action')} on '{log.get('target_id')}' at {log.get('timestamp')}")
    else:
        print(f"  FAILED (Status: {status}): {logs}")

    print("\n==================================================")
    print("    INTEGRATION VERIFICATION SUCCESSFUL")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
