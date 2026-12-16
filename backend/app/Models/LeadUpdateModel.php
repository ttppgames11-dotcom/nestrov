<?php

namespace App\Models;

use CodeIgniter\Model;

/**
 * Immutable follow-up & activity log entries for leads (insert and read only).
 */
class LeadUpdateModel extends Model
{
    public const ACTIVITY_TYPES = ['call', 'email', 'meeting', 'note', 'status_change'];

    protected $table            = 'lead_updates';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'lead_id',
        'status_id',
        'activity_type',
        'message',
        'next_interaction_date',
        'created_by',
        'created_at',
    ];

    protected $useTimestamps = false;

    /**
     * Returns chronological (newest-first) follow-up history for a lead.
     *
     * @return list<array<string, mixed>>
     */
    public function getByLeadId(int $leadId, string $activityType = ''): array
    {
        $builder = $this->db->table('lead_updates lu')
            ->select(
                'lu.id, lu.lead_id, lu.status_id, lu.activity_type, lu.message, lu.next_interaction_date, lu.created_by, lu.created_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ' .
                'u.name AS updated_by_name, u.email AS updated_by_email'
            )
            ->join('lead_statuses ls', 'ls.id = lu.status_id', 'left')
            ->join('users u', 'u.id = lu.created_by', 'left')
            ->where('lu.lead_id', $leadId);

        if ($activityType !== '' && in_array($activityType, self::ACTIVITY_TYPES, true)) {
            $builder->where('lu.activity_type', $activityType);
        }

        $rows = $builder
            ->orderBy('lu.created_at', 'DESC')
            ->orderBy('lu.id', 'DESC')
            ->get()
            ->getResultArray();

        return array_map([$this, 'castRow'], $rows);
    }

    /**
     * Returns upcoming follow-ups (latest scheduled update per lead with next_interaction_date >= today),
     * strictly scoped by lead ownership for non-admin users.
     *
     * @param array<string, mixed> $authUser
     * @return list<array<string, mixed>>
     */
    public function getUpcomingFollowUps(array $authUser, int $limit = 10): array
    {
        $today = date('Y-m-d');

        $builder = $this->baseScheduledQuery($authUser)
            ->where('lu.next_interaction_date >=', $today)
            ->orderBy('lu.next_interaction_date', 'ASC')
            ->orderBy('lu.id', 'DESC')
            ->limit($limit);

        return array_map([$this, 'castScheduledRow'], $builder->get()->getResultArray());
    }

    /**
     * Full Follow-up Center queue scoped by ownership with bucket counts & filtering.
     *
     * @param array<string, mixed> $authUser
     * @return array{summary: array<string, int>, items: list<array<string, mixed>>}
     */
    public function getFollowUpQueue(array $authUser, string $bucket = 'all', string $search = ''): array
    {
        $today = date('Y-m-d');

        $allRows = array_map(
            [$this, 'castScheduledRow'],
            $this->baseScheduledQuery($authUser, $search)
                ->orderBy('lu.next_interaction_date', 'ASC')
                ->orderBy('lu.id', 'DESC')
                ->get()
                ->getResultArray()
        );

        $overdueCount  = 0;
        $todayCount    = 0;
        $upcomingCount = 0;
        $filtered      = [];

        foreach ($allRows as $row) {
            $date = (string) $row['next_interaction_date'];
            if ($date < $today) {
                $overdueCount++;
                $rowBucket = 'overdue';
            } elseif ($date === $today) {
                $todayCount++;
                $rowBucket = 'today';
            } else {
                $upcomingCount++;
                $rowBucket = 'upcoming';
            }

            $row['bucket'] = $rowBucket;

            if ($bucket === 'all' || $bucket === $rowBucket) {
                $filtered[] = $row;
            }
        }

        return [
            'summary' => [
                'overdue'  => $overdueCount,
                'today'    => $todayCount,
                'upcoming' => $upcomingCount,
                'all'      => count($allRows),
            ],
            'items' => $filtered,
        ];
    }

    /**
     * Returns latest activity entries across all visible leads for the Dashboard feed.
     *
     * @param array<string, mixed> $authUser
     * @return list<array<string, mixed>>
     */
    public function getRecentActivities(array $authUser, int $limit = 10): array
    {
        $builder = $this->db->table('lead_updates lu')
            ->select(
                'lu.id, lu.lead_id, lu.status_id, lu.activity_type, lu.message, lu.next_interaction_date, lu.created_by, lu.created_at, ' .
                'l.name AS lead_name, l.company, l.country_code, l.phone, ' .
                'ls.name AS status_name, ls.color AS status_color, ' .
                'u.name AS updated_by_name'
            )
            ->join('leads l', 'l.id = lu.lead_id', 'inner')
            ->join('lead_statuses ls', 'ls.id = lu.status_id', 'left')
            ->join('users u', 'u.id = lu.created_by', 'left');

        if (($authUser['role'] ?? 'user') !== 'admin') {
            $builder->where('l.created_by', (int) $authUser['id']);
        }

        $rows = $builder
            ->orderBy('lu.created_at', 'DESC')
            ->orderBy('lu.id', 'DESC')
            ->limit($limit)
            ->get()
            ->getResultArray();

        return array_map([$this, 'castRow'], $rows);
    }

    /**
     * @param array<string, mixed> $authUser
     * @return \CodeIgniter\Database\BaseBuilder
     */
    private function baseScheduledQuery(array $authUser, string $search = '')
    {
        $builder = $this->db->table('lead_updates lu')
            ->select(
                'lu.id, lu.lead_id, lu.status_id, lu.activity_type, lu.message, lu.next_interaction_date, lu.created_at, ' .
                'l.name AS lead_name, l.company, l.country_code, l.phone, l.priority, l.deal_value, l.created_by AS lead_owner_id, ' .
                'ls.name AS status_name, ls.color AS status_color, ' .
                'owner.name AS owner_name, author.name AS updated_by_name'
            )
            ->join('leads l', 'l.id = lu.lead_id', 'inner')
            ->join('lead_statuses ls', 'ls.id = l.status_id', 'left')
            ->join('users owner', 'owner.id = l.created_by', 'left')
            ->join('users author', 'author.id = lu.created_by', 'left')
            ->where('lu.id IN (SELECT MAX(lu_latest.id) FROM lead_updates lu_latest GROUP BY lu_latest.lead_id)', null, false)
            ->where('lu.next_interaction_date IS NOT NULL', null, false);

        if (($authUser['role'] ?? 'user') !== 'admin') {
            $builder->where('l.created_by', (int) $authUser['id']);
        }

        $search = trim($search);
        if ($search !== '') {
            $builder->groupStart()
                ->like('l.name', $search)
                ->orLike('l.company', $search)
                ->orLike('l.phone', $search)
                ->orLike('lu.message', $search)
                ->groupEnd();
        }

        return $builder;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function castRow(array $row): array
    {
        $row['id']         = (int) $row['id'];
        $row['lead_id']    = (int) $row['lead_id'];
        $row['status_id']  = (int) $row['status_id'];
        $row['created_by'] = (int) $row['created_by'];

        return $row;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function castScheduledRow(array $row): array
    {
        $row['id']            = (int) $row['id'];
        $row['lead_id']       = (int) $row['lead_id'];
        $row['status_id']     = (int) $row['status_id'];
        $row['lead_owner_id'] = (int) $row['lead_owner_id'];
        $row['deal_value']    = ($row['deal_value'] !== null && $row['deal_value'] !== '') ? (float) $row['deal_value'] : null;

        return $row;
    }
}
