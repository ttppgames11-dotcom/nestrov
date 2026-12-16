<?php

namespace App\Controllers\Api;

use App\Controllers\BaseController;
use App\Libraries\AuthContext;
use CodeIgniter\HTTP\ResponseInterface;

abstract class BaseApiController extends BaseController
{
    /**
     * @return array<string, mixed>
     */
    protected function authUser(): array
    {
        return AuthContext::user() ?? [];
    }

    /**
     * Parses JSON request body safely, falling back to POST/form fields.
     *
     * @return array<string, mixed>
     */
    protected function getJsonInput(): array
    {
        $rawBody = trim((string) $this->request->getBody());
        if ($rawBody !== '') {
            $decoded = json_decode($rawBody, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }

        $post = $this->request->getPost();

        return is_array($post) ? $post : [];
    }

    /**
     * @param mixed $data
     */
    protected function success($data = null, string $message = 'Success', int $statusCode = 200): ResponseInterface
    {
        $payload = [
            'status'  => 'success',
            'message' => $message,
        ];

        if ($data !== null) {
            $payload['data'] = $data;
        }

        return $this->response->setStatusCode($statusCode)->setJSON($payload);
    }

    /**
     * @param array<string, string|list<string>> $errors
     */
    protected function error(string $message, int $statusCode = 400, array $errors = []): ResponseInterface
    {
        $payload = [
            'status'  => 'error',
            'message' => $message,
        ];

        if ($errors !== []) {
            $payload['errors'] = $errors;
        }

        return $this->response->setStatusCode($statusCode)->setJSON($payload);
    }

    /**
     * @param array<string, string> $errors
     */
    protected function validationError(array $errors, string $message = 'Please fix the highlighted validation errors.'): ResponseInterface
    {
        return $this->error($message, 422, $errors);
    }

    protected function forbidden(string $message = 'Forbidden: You do not have permission to access this resource.'): ResponseInterface
    {
        return $this->error($message, 403);
    }

    protected function notFound(string $message = 'Resource not found.'): ResponseInterface
    {
        return $this->error($message, 404);
    }
}
