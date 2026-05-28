package com.forum.controller;

import com.forum.dto.PostCreateDto;
import com.forum.model.Category;
import com.forum.model.Post;
import com.forum.model.User;
import com.forum.repository.CategoryRepository;
import com.forum.repository.PostRepository;
import com.forum.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/posts")
@CrossOrigin(origins = "*")
public class PostController {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    private final RestTemplate restTemplate = new RestTemplate();

    @GetMapping
    public ResponseEntity<List<Post>> getAllPosts(
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) Integer userId) {
        if (categoryId != null) {
            return ResponseEntity.ok(postRepository.findByCategoryId(categoryId));
        }
        if (userId != null) {
            return ResponseEntity.ok(postRepository.findByUserId(userId));
        }
        return ResponseEntity.ok(postRepository.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getPostById(@PathVariable Integer id) {
        Optional<Post> postOpt = postRepository.findById(id);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Post not found");
        }

        Post post = postOpt.get();
        // Increment views count on read
        post.setViewsCount(post.getViewsCount() + 1);
        Post updatedPost = postRepository.save(post);

        return ResponseEntity.ok(updatedPost);
    }

    @PostMapping
    public ResponseEntity<?> createPost(@Valid @RequestBody PostCreateDto postDto) {
        Optional<User> userOpt = userRepository.findById(postDto.getUserId());
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("User not found");
        }

        Optional<Category> categoryOpt = categoryRepository.findById(postDto.getCategoryId());
        if (categoryOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Category not found");
        }

        Post post = new Post(userOpt.get(), categoryOpt.get(), postDto.getTitle(), postDto.getContent());
        Post savedPost = postRepository.save(post);

        // Notify Node.js backend to generate and store vector embedding (resilient to failure)
        triggerEmbeddingGeneration(savedPost);

        return ResponseEntity.status(HttpStatus.CREATED).body(savedPost);
    }

    @PutMapping("/{id}/like")
    public ResponseEntity<?> likePost(@PathVariable Integer id) {
        Optional<Post> postOpt = postRepository.findById(id);
        if (postOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Post not found");
        }

        Post post = postOpt.get();
        post.setLikesCount(post.getLikesCount() + 1);
        Post updatedPost = postRepository.save(post);

        return ResponseEntity.ok(updatedPost);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deletePost(@PathVariable Integer id) {
        if (!postRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Post not found");
        }
        postRepository.deleteById(id);
        return ResponseEntity.ok("Post deleted successfully");
    }

    private void triggerEmbeddingGeneration(Post post) {
        try {
            String nodeUrl = System.getenv("NODE_BACKEND_URL");
            if (nodeUrl == null || nodeUrl.isEmpty()) {
                nodeUrl = "http://backend-node:3000"; // Fallback to Docker internal service URL
            }
            String endpoint = nodeUrl + "/api/nosql/embeddings";

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            Map<String, Object> body = new HashMap<>();
            body.put("postId", post.getId());
            body.put("title", post.getTitle());
            body.put("content", post.getContent());

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);
            
            // Execute POST asynchronously or with a short timeout to prevent blocking thread
            restTemplate.postForObject(endpoint, request, String.class);
            System.out.println("Successfully triggered embedding synchronization for post: " + post.getId());
        } catch (Exception e) {
            // Log warning but do not interrupt the post creation response
            System.err.println("Warning: Failed to sync vector embedding to Node.js backend: " + e.getMessage());
        }
    }
}
