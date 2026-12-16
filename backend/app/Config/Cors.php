<?php

namespace Config;

use CodeIgniter\Config\BaseConfig;

/**
 * Cross-Origin Resource Sharing (CORS) Configuration
 */
class Cors extends BaseConfig
{
    /**
     * @var array{
     *      allowedOrigins: list<string>,
     *      allowedOriginsPatterns: list<string>,
     *      supportsCredentials: bool,
     *      allowedHeaders: list<string>,
     *      exposedHeaders: list<string>,
     *      allowedMethods: list<string>,
     *      maxAge: int,
     *  }
     */
    public array $default = [
        'allowedOrigins' => [
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:5174',
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'https://voluble-gaufre-0fe875.netlify.app',
        ],
        'allowedOriginsPatterns' => [
            'http://localhost(:\d+)?',
            'http://127\.0\.0\.1(:\d+)?',
        ],
        'supportsCredentials' => true,
        'allowedHeaders' => [
            'Authorization',
            'Content-Type',
            'Accept',
            'Origin',
            'X-Requested-With',
        ],
        'exposedHeaders' => [
            'Content-Disposition',
        ],
        'allowedMethods' => [
            'GET',
            'POST',
            'PUT',
            'PATCH',
            'DELETE',
            'OPTIONS',
        ],
        'maxAge' => 7200,
    ];
}
