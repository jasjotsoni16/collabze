package com.collabze.user;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Other members, as anyone may see them. Public: profiles are visible without signing in. */
@RestController
@RequestMapping("/api/v1/users")
class UsersController {

    private final UserService userService;

    UsersController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/{username}")
    Profile profile(@PathVariable String username) {
        return userService.profile(username);
    }
}
