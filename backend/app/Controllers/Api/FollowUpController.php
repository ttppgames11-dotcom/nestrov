<?php

namespace App\Controllers\Api;

use App\Models\LeadUpdateModel;
use CodeIgniter\HTTP\ResponseInterface;

class FollowUpController extends BaseApiController
{
    public function index(): ResponseInterface
    {
        $bucket = strtolower(trim((string) ($this->request->getGet('bucket') ?? 'all')));
        if (! in_array($bucket, ['all', 'overdue', 'today', 'upcoming'], true)) {
            $bucket = 'all';
        }

        $search = (string) ($this->request->getGet('search') ?? '');

        $model = new LeadUpdateModel();
        $queue = $model->getFollowUpQueue($this->authUser(), $bucket, $search);

        return $this->success([
            'bucket'  => $bucket,
            'summary' => $queue['summary'],
            'items'   => $queue['items'],
        ], 'Follow-up queue retrieved.');
    }
}
