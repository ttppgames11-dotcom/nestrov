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
        $followUpQueue     = $leadUpdateModel->getFollowUpQueue($authUser, 'all');
        $recentLeads       = $leadModel->getRecentLeads($authUser, 8);
        $recentActivities  = $leadUpdateModel->getRecentActivities($authUser, 10);

        return $this->success([
            'scope'                => AuthContext::isAdmin() ? 'all' : 'own',
            'total_leads'          => $stats['total_leads'],
            'total_pipeline_value' => $stats['total_pipeline_value'],
            'won_value'            => $stats['won_value'],
            'converted_count'      => $stats['converted_count'],
            'conversion_rate'      => $stats['conversion_rate'],
            'high_priority_count'  => $stats['high_priority_count'],
            'status_counts'        => $stats['status_counts'],
            'source_counts'        => $stats['source_counts'],
            'priority_counts'      => $stats['priority_counts'],
            'daily_trend'          => $stats['daily_trend'],
            'follow_up_summary'    => $followUpQueue['summary'],
            'upcoming_follow_ups'  => $upcomingFollowUps,
            'recent_leads'         => $recentLeads,
            'recent_activities'    => $recentActivities,
        ], 'Dashboard data retrieved.');
    }
}
