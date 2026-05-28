package com.forum.dto;

import com.forum.model.User;

public class AuthResponseDto {

    private String token;
    private User user;

    public AuthResponseDto() {}

    public AuthResponseDto(String token, User user) {
        this.token = token;
        this.user = user;
    }

    // Getters & Setters
    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }
}
