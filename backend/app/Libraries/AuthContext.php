<?php

namespace App\Libraries;

/**
 * Holds the authenticated user for the current HTTP request lifecycle.
 */
class AuthContext
{
    /**
     * @var array<string, mixed>|null
     */
    private static ?array $user = null;

    /**
     * @param array<string, mixed>|null $user
     */
    public static function setUser(?array $user): void
    {
        self::$user = $user;
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function user(): ?array
    {
        return self::$user;
    }

    public static function id(): int
    {
        return (int) (self::$user['id'] ?? 0);
    }

    public static function role(): string
    {
        return (string) (self::$user['role'] ?? '');
    }

    public static function isAdmin(): bool
    {
        return self::role() === 'admin';
    }
}
