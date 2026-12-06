package com.collabze.user;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface UserRepository extends JpaRepository<User, UUID> {

    /** Emails are stored lowercase, so callers pass the normalised value. */
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Uses the case-insensitive unique index {@code lower(username)}. */
    @Query("select u from User u where lower(u.username) = lower(:username)")
    Optional<User> findByUsernameIgnoreCase(String username);

    /** Matches the case-insensitive unique index {@code lower(username)}. */
    @Query("select count(u) > 0 from User u where lower(u.username) = lower(:username)")
    boolean existsByUsernameIgnoreCase(String username);
}
