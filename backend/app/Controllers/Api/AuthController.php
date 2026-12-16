<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Libraries\JwtService;
use App\Models\UserModel;
use CodeIgniter\HTTP\ResponseInterface;

class AuthController extends BaseApiController
{
    public function login(): ResponseInterface
    {
        $input    = $this->getJsonInput();
        $email    = strtolower(trim((string) ($input['email'] ?? '')));
        $password = (string) ($input['password'] ?? '');

        $errors = [];
        if ($email === '') {
            $errors['email'] = 'Email address is required.';
        } elseif (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        }

        if ($password === '') {
            $errors['password'] = 'Password is required.';
        }

        if ($errors !== []) {
            return $this->validationError($errors);
        }

        $userModel = new UserModel();
        $user      = $userModel->findByEmail($email);

        if (! $user || ! password_verify($password, (string) $user['password_hash'])) {
            return $this->error('Invalid email or password.', 401);
        }

        if ((int) $user['is_active'] !== 1) {
            return $this->error('Your account is inactive. Please contact an administrator.', 403);
        }

        $jwtService = new JwtService();
        $token      = $jwtService->generateToken($user);

        unset($user['password_hash']);
        $user['id']        = (int) $user['id'];
        $user['is_active'] = (int) $user['is_active'];

        return $this->success([
            'token'      => $token,
            'token_type' => 'Bearer',
            'expires_in' => $jwtService->getTtl(),
            'user'       => $user,
        ], 'Login successful.');
    }

    public function me(): ResponseInterface
    {
        $userModel = new UserModel();
        $user      = $userModel->findSanitized(AuthContext::id());

        if (! $user) {
            return $this->notFound('User account not found.');
        }

        return $this->success(['user' => $user], 'Profile retrieved.');
    }

    public function logout(): ResponseInterface
    {
        return $this->success(null, 'Logged out successfully.');
    }

    public function changePassword(): ResponseInterface
    {
        $input           = $this->getJsonInput();
        $currentPassword = (string) ($input['current_password'] ?? '');
        $newPassword     = (string) ($input['new_password'] ?? '');
        $confirmPassword = (string) ($input['confirm_password'] ?? '');

        $errors = [];
        if ($currentPassword === '') {
            $errors['current_password'] = 'Current password is required.';
        }
        if ($newPassword === '') {
            $errors['new_password'] = 'New password is required.';
        } elseif (strlen($newPassword) < 6) {
            $errors['new_password'] = 'New password must be at least 6 characters.';
        }
        if ($confirmPassword !== $newPassword) {
            $errors['confirm_password'] = 'Password confirmation does not match.';
        }

        if ($errors !== []) {
            return $this->validationError($errors);
        }

        $userModel = new UserModel();
        $user      = $userModel->find(AuthContext::id());

        if (! $user || ! password_verify($currentPassword, (string) $user['password_hash'])) {
            return $this->validationError(['current_password' => 'Current password is incorrect.']);
        }

        $userModel->update(AuthContext::id(), [
            'password_hash' => password_hash($newPassword, PASSWORD_BCRYPT),
        ]);

        return $this->success(null, 'Password updated successfully.');
    }
}
