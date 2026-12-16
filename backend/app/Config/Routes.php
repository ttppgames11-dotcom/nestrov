<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Home::index');

$routes->group('api', ['namespace' => 'App\Controllers\Api'], static function (RouteCollection $routes) {
    // Handle CORS preflight gracefully
    $routes->options('(:any)', static fn () => service('response')->setStatusCode(204));

    // Public authentication routes
    $routes->post('auth/login', 'AuthController::login');

    // Authenticated routes
    $routes->group('', ['filter' => 'auth'], static function (RouteCollection $routes) {
        // Auth session endpoints
        $routes->get('auth/me', 'AuthController::me');
        $routes->post('auth/logout', 'AuthController::logout');
        $routes->put('auth/password', 'AuthController::changePassword');

        // Dashboard & Follow-up Queue
        $routes->get('dashboard', 'DashboardController::index');
        $routes->get('follow-ups', 'FollowUpController::index');

        // Lead statuses (read available to all authenticated users)
        $routes->get('statuses', 'StatusController::index');

        // Admin-only status management
        $routes->group('statuses', ['filter' => 'admin'], static function (RouteCollection $routes) {
            $routes->post('/', 'StatusController::create');
            $routes->put('(:num)', 'StatusController::update/$1');
            $routes->patch('(:num)/toggle', 'StatusController::toggle/$1');
            $routes->delete('(:num)', 'StatusController::delete/$1');
        });

        // Admin-only lead import/export (registered before numeric (:num) routes)
        $routes->group('leads', ['filter' => 'admin'], static function (RouteCollection $routes) {
            $routes->post('import', 'LeadController::import');
            $routes->get('export', 'LeadController::export');
            $routes->get('import-template', 'LeadController::importTemplate');
        });

        // Lead CRUD, bulk actions & follow-up updates (RBAC + ownership enforced in controller)
        $routes->get('leads', 'LeadController::index');
        $routes->post('leads', 'LeadController::create');
        $routes->post('leads/bulk', 'LeadController::bulk');
        $routes->get('leads/(:num)', 'LeadController::show/$1');
        $routes->put('leads/(:num)', 'LeadController::update/$1');
        $routes->patch('leads/(:num)/status', 'LeadController::updateStatus/$1');
        $routes->delete('leads/(:num)', 'LeadController::delete/$1');
        $routes->post('leads/(:num)/updates', 'LeadController::addUpdate/$1');

        // Admin-only user management
        $routes->group('users', ['filter' => 'admin'], static function (RouteCollection $routes) {
            $routes->get('/', 'UserController::index');
            $routes->get('(:num)', 'UserController::show/$1');
            $routes->post('/', 'UserController::create');
            $routes->put('(:num)', 'UserController::update/$1');
            $routes->patch('(:num)/toggle', 'UserController::toggle/$1');
        });
    });
});
