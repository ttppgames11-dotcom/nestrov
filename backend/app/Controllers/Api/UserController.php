<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Models\UserModel;
use CodeIgniter\HTTP\ResponseInterface;

class UserController extends BaseApiController
{
    public function index(): ResponseInterface
    {
        $filters = [
            'search'    => (string) ($this->request->getGet('search') ?? ''),
            'role'      => (string) ($this->request->getGet('role') ?? ''),
            'is_active' => $this->request->getGet('is_active'),
        ];

        $page    = max(1, (int) ($this->request->getGet('page') ?? 1));
        $perPage = min(100, max(1, (int) ($this->request->getGet('per_page') ?? 20)));

        $userModel = new UserModel();
        $result    = $userModel->getPaginatedUsers($filters, $page, $perPage);

        return $this->success([
            'users'      => $result['data'],
            'pagination' => $result['pagination'],
        ], 'Users retrieved.');
    }

    public function show(int $id): ResponseInterface
    {
        $userModel = new UserModel();
        $user      = $userModel->findSanitized($id);

        if (! $user) {
            return $this->notFound('User not found.');
        }

        return $this->success(['user' => $user], 'User retrieved.');
    }

    public function create(): ResponseInterface
    {
        $input    = $this->getJsonInput();
        $name     = trim((string) ($input['name'] ?? ''));
        $email    = strtolower(trim((string) ($input['email'] ?? '')));
        $password = (string) ($input['password'] ?? '');
        $role     = strtolower(trim((string) ($input['role'] ?? 'user')));
        $isActive = isset($input['is_active']) ? ((int) (bool) $input['is_active']) : 1;

        $errors    = [];
        $userModel = new UserModel();

        if ($name === '') {
            $errors['name'] = 'Name is required.';
        } elseif (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
            $errors['name'] = 'Name must be between 2 and 100 characters.';
        }

        if ($email === '') {
            $errors['email'] = 'Email address is required.';
        } elseif (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        } elseif ($userModel->findByEmail($email) !== null) {
            $errors['email'] = 'An account with this email already exists.';
        }

        if ($password === '') {
            $errors['password'] = 'Password is required.';
        } elseif (strlen($password) < 6) {
            $errors['password'] = 'Password must be at least 6 characters.';
        }

        if (! in_array($role, ['admin', 'user'], true)) {
            $errors['role'] = 'Role must be either admin or user.';
        }

        if ($errors !== []) {
            return $this->validationError($errors);
        }

        $newId = $userModel->insert([
            'name'          => $name,
            'email'         => $email,
            'password_hash' => password_hash($password, PASSWORD_BCRYPT),
            'role'          => $role,
            'is_active'     => $isActive,
        ]);

        return $this->success(['user' => $userModel->findSanitized((int) $newId)], 'User created successfully.', 201);
    }

    public function update(int $id): ResponseInterface
    {
        $userModel = new UserModel();
        $existing  = $userModel->find($id);

        if (! $existing) {
            return $this->notFound('User not found.');
        }

        $input    = $this->getJsonInput();
        $name     = trim((string) ($input['name'] ?? ''));
        $email    = strtolower(trim((string) ($input['email'] ?? '')));
        $password = (string) ($input['password'] ?? '');
        $role     = strtolower(trim((string) ($input['role'] ?? (string) $existing['role'])));
        $isActive = isset($input['is_active']) ? ((int) (bool) $input['is_active']) : (int) $existing['is_active'];

        $errors = [];

        if ($name === '') {
            $errors['name'] = 'Name is required.';
        } elseif (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
            $errors['name'] = 'Name must be between 2 and 100 characters.';
        }

        if ($email === '') {
            $errors['email'] = 'Email address is required.';
        } elseif (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        } else {
            $emailOwner = $userModel->findByEmail($email);
            if ($emailOwner !== null && (int) $emailOwner['id'] !== $id) {
                $errors['email'] = 'Another user already uses this email address.';
            }
        }

        if ($password !== '' && strlen($password) < 6) {
            $errors['password'] = 'Password must be at least 6 characters.';
        }

        if (! in_array($role, ['admin', 'user'], true)) {
            $errors['role'] = 'Role must be either admin or user.';
        }

        // Prevent Admin from locking themselves out
        if ($id === AuthContext::id()) {
            if ($isActive === 0) {
                $errors['is_active'] = 'You cannot deactivate your own active admin account.';
            }
            if ($role !== 'admin') {
                $errors['role'] = 'You cannot remove your own admin role.';
            }
        }

        if ($errors !== []) {
            return $this->validationError($errors);
        }

        $payload = [
            'name'      => $name,
            'email'     => $email,
            'role'      => $role,
            'is_active' => $isActive,
        ];

        if ($password !== '') {
            $payload['password_hash'] = password_hash($password, PASSWORD_BCRYPT);
        }

        $userModel->update($id, $payload);

        return $this->success(['user' => $userModel->findSanitized($id)], 'User updated successfully.');
    }

    public function toggle(int $id): ResponseInterface
    {
        if ($id === AuthContext::id()) {
            return $this->error('You cannot deactivate your own currently logged-in account.', 422);
        }

        $userModel = new UserModel();
        $existing  = $userModel->find($id);

        if (! $existing) {
            return $this->notFound('User not found.');
        }

        $newState = ((int) $existing['is_active'] === 1) ? 0 : 1;
        $userModel->update($id, ['is_active' => $newState]);

        return $this->success(
            ['user' => $userModel->findSanitized($id)],
            $newState === 1 ? 'User account activated.' : 'User account deactivated.'
        );
    }
}
