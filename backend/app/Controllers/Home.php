<?php

namespace App\Controllers;

use CodeIgniter\HTTP\ResponseInterface;

class Home extends BaseController
{
    public function index(): ResponseInterface
    {
        return $this->response->setJSON([
            'status'       => 'ok',
            'service'      => 'Lead Management System REST API (CodeIgniter 4)',
            'api_base'     => base_url('api'),
            'frontend_url' => 'http://localhost:5174',
        ]);
    }
}
