<?php

namespace App\Models;

use CodeIgniter\Model;

/**
 * Immutable follow-up history entries for leads (insert and read only).
 */
class LeadUpdateModel extends Model
{
    protected $table            = 'lead_updates';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'lead_id',
        'status_id',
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
    public function getByLeadId(int $leadId): array
    {
        $rows = $this->db->table('lead_updates lu')
            ->select(
                'lu.id, lu.lead_id, lu.status_id, lu.message, lu.next_interaction_date, lu.created_by, lu.created_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ' .
                'u.name AS updated_by_name, u.email AS updated_by_email'
            )
            ->join('lead_statuses ls', 'ls.id = lu.status_id', 'left')
            ->join('users u', 'u.id = lu.created_by', 'left')
            ->where('lu.lead_id', $leadId)
            ->orderBy('lu.created_at', 'DESC')
            ->orderBy('lu.id', 'DESC')
            ->get()
            ->getResultArray();

        foreach ($rows as &$row) {
            $row['id']         = (int) $row['id'];
            $row['lead_id']    = (int) $row['lead_id'];
            $row['status_id']  = (int) $row['status_id'];
            $row['created_by'] = (int) $row['created_by'];
        }

        return $rows;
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

        $builder = $this->db->table('lead_updates lu')
            ->select(
                'lu.id, lu.lead_id, lu.status_id, lu.message, lu.next_interaction_date, lu.created_at, ' .
                'l.name AS lead_name, l.country_code, l.phone, l.created_by AS lead_owner_id, ' .
                'ls.name AS status_name, ls.color AS status_color, ' .
                'owner.name AS owner_name, author.name AS updated_by_name'
            )
            ->join('leads l', 'l.id = lu.lead_id', 'inner')
            ->join('lead_statuses ls', 'ls.id = l.status_id', 'left')
            ->join('users owner', 'owner.id = l.created_by', 'left')
            ->join('users author', 'author.id = lu.created_by', 'left')
            ->where('lu.id IN (SELECT MAX(lu_latest.id) FROM lead_updates lu_latest GROUP BY lu_latest.lead_id)', null, false)
            ->where('lu.next_interaction_date >=', $today);

        if (($authUser['role'] ?? 'user') !== 'admin') {
            $builder->where('l.created_by', (int) $authUser['id']);
        }

        $rows = $builder
            ->orderBy('lu.next_interaction_date', 'ASC')
            ->orderBy('lu.id', 'DESC')
            ->limit($limit)
            ->get()
            ->getResultArray();

        foreach ($rows as &$row) {
            $row['id']            = (int) $row['id'];
            $row['lead_id']       = (int) $row['lead_id'];
            $row['status_id']     = (int) $row['status_id'];
            $row['lead_owner_id'] = (int) $row['lead_owner_id'];
        }

        return $rows;
    }
}
