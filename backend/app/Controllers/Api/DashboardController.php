<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Models\LeadModel;
use App\Models\LeadUpdateModel;
use CodeIgniter\HTTP\ResponseInterface;

class DashboardController extends BaseApiController
{
    public function index(): ResponseInterface
    {
        $authUser        = $this->authUser();
        $leadModel       = new LeadModel();
        $leadUpdateModel = new LeadUpdateModel();

        $stats             = $leadModel->getDashboardStats($authUser);
        $upcomingFollowUps = $leadUpdateModel->getUpcomingFollowUps($authUser, 10);
        $recentLeads       = $leadModel->getRecentLeads($authUser, 8);

        return $this->success([
            'scope'               => AuthContext::isAdmin() ? 'all' : 'own',
            'total_leads'         => $stats['total_leads'],
            'status_counts'       => $stats['status_counts'],
            'upcoming_follow_ups' => $upcomingFollowUps,
            'recent_leads'        => $recentLeads,
        ], 'Dashboard data retrieved.');
    }
}
