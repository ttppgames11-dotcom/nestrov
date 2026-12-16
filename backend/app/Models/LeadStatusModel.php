<?php

namespace App\Models;

use CodeIgniter\Model;

class LeadStatusModel extends Model
{
    protected $table            = 'lead_statuses';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'name',
        'color',
        'is_active',
        'sort_order',
    ];

    protected $useTimestamps = true;
    protected $dateFormat    = 'datetime';
    protected $createdField  = 'created_at';
    protected $updatedField  = 'updated_at';

    /**
     * Returns statuses ordered by sort_order, with optional usage count.
     *
     * @return list<array<string, mixed>>
     */
    public function getStatuses(bool $activeOnly = false, ?array $authUser = null): array
    {
        $builder = $this->db->table('lead_statuses ls')
            ->select('ls.id, ls.name, ls.color, ls.is_active, ls.sort_order, ls.created_at, ls.updated_at');

        if ($activeOnly) {
            $builder->where('ls.is_active', 1);
        }

        $rows = $builder
            ->orderBy('ls.sort_order', 'ASC')
            ->orderBy('ls.id', 'ASC')
            ->get()
            ->getResultArray();

        // Compute usage counts (scoped to user if non-admin, or global for admin management)
        $leadCountsQuery = $this->db->table('leads')
            ->select('status_id, COUNT(*) AS cnt')
            ->groupBy('status_id');

        if ($authUser !== null && ($authUser['role'] ?? 'user') !== 'admin') {
            $leadCountsQuery->where('created_by', (int) $authUser['id']);
        }

        $countMap = [];
        foreach ($leadCountsQuery->get()->getResultArray() as $cRow) {
            $countMap[(int) $cRow['status_id']] = (int) $cRow['cnt'];
        }

        foreach ($rows as &$row) {
            $row['id']          = (int) $row['id'];
            $row['is_active']   = (int) $row['is_active'];
            $row['sort_order']  = (int) $row['sort_order'];
            $row['leads_count'] = $countMap[$row['id']] ?? 0;
        }

        return $rows;
    }

    public function findActiveByNameInsensitive(string $name): ?array
    {
        $needle = mb_strtolower(trim($name));
        $rows   = $this->where('is_active', 1)->findAll();

        foreach ($rows as $row) {
            if (mb_strtolower(trim((string) $row['name'])) === $needle) {
                return $row;
            }
        }

        return null;
    }

    /**
     * Returns map of lowercased status name => status row for active statuses.
     *
     * @return array<string, array<string, mixed>>
     */
    public function getActiveNameMap(): array
    {
        $rows = $this->where('is_active', 1)->findAll();
        $map  = [];

        foreach ($rows as $row) {
            $map[mb_strtolower(trim((string) $row['name']))] = $row;
        }

        return $map;
    }

    public function getReferenceCounts(int $statusId): array
    {
        $leadsCount = (int) $this->db->table('leads')
            ->where('status_id', $statusId)
            ->countAllResults();

        $updatesCount = (int) $this->db->table('lead_updates')
            ->where('status_id', $statusId)
            ->countAllResults();

        return [
            'leads'   => $leadsCount,
            'updates' => $updatesCount,
            'total'   => $leadsCount + $updatesCount,
        ];
    }
}
