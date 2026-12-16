<?php

namespace App\Filters;

use App\Libraries\AuthContext;
use App\Libraries\JwtService;
use App\Models\UserModel;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use Throwable;

/**
 * Verifies Bearer JWT token and loads active user record into AuthContext.
 */
class AuthFilter implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        AuthContext::setUser(null);

        if (strtoupper($request->getMethod()) === 'OPTIONS') {
            return null;
        }

        $authHeader = $request->getHeaderLine('Authorization');
        if ($authHeader === '' && isset($_SERVER['HTTP_AUTHORIZATION'])) {
            $authHeader = (string) $_SERVER['HTTP_AUTHORIZATION'];
        }
        if ($authHeader === '' && isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
            $authHeader = (string) $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
        }

        if (! preg_match('/^Bearer\s+(\S+)$/i', trim($authHeader), $matches)) {
            return $this->unauthorized('Authentication token is required.');
        }

        try {
            $jwtService = new JwtService();
            $payload    = $jwtService->decodeToken($matches[1]);
        } catch (Throwable $e) {
            return $this->unauthorized('Invalid or expired authentication token.');
        }

        $userId = (int) ($payload['sub'] ?? 0);
        if ($userId <= 0) {
            return $this->unauthorized('Invalid token subject.');
        }

        $userModel = new UserModel();
        $user      = $userModel->find($userId);

        if (! $user) {
            return $this->unauthorized('Authenticated user account not found.');
        }

        if ((int) $user['is_active'] !== 1) {
            return service('response')
                ->setStatusCode(403)
                ->setJSON([
                    'status'  => 'error',
                    'message' => 'Your account has been deactivated. Please contact an administrator.',
                ]);
        }

        unset($user['password_hash']);
        $user['id']        = (int) $user['id'];
        $user['is_active'] = (int) $user['is_active'];

        AuthContext::setUser($user);

        return null;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        return null;
    }

    private function unauthorized(string $message): ResponseInterface
    {
        return service('response')
            ->setStatusCode(401)
            ->setJSON([
                'status'  => 'error',
                'message' => $message,
            ]);
    }
}
