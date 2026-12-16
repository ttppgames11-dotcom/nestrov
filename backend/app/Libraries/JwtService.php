<?php

namespace App\Libraries;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

/**
 * Handles JWT token generation and verification for API authentication.
 */
class JwtService
{
    private string $secret;
    private int $ttl;

    public function __construct()
    {
        $secret = (string) env('jwt.secret', '');
        if ($secret === '') {
            $secret = 'lead-management-fallback-dev-secret-change-me';
        }
        $this->secret = $secret;
        $this->ttl    = max(300, (int) env('jwt.ttl', 86400));
    }

    /**
     * @param array<string, mixed> $user
     */
    public function generateToken(array $user): string
    {
        $now = time();

        $payload = [
            'iss'  => base_url(),
            'sub'  => (int) $user['id'],
            'role' => (string) $user['role'],
            'iat'  => $now,
            'exp'  => $now + $this->ttl,
        ];

        return JWT::encode($payload, $this->secret, 'HS256');
    }

    /**
     * @return array<string, mixed>
     */
    public function decodeToken(string $token): array
    {
        $decoded = JWT::decode($token, new Key($this->secret, 'HS256'));

        return (array) $decoded;
    }

    public function getTtl(): int
    {
        return $this->ttl;
    }
}
