<?php

namespace App\Models;

use CodeIgniter\Database\RawSql;
use CodeIgniter\Model;

class LeadModel extends Model
{
    protected $table            = 'leads';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'name',
        'country_code',
        'phone',
        'status_id',
        'created_by',
    ];

    protected $useTimestamps = true;
    protected $dateFormat    = 'datetime';
    protected $createdField  = 'created_at';
    protected $updatedField  = 'updated_at';

    public static function normalizeCountryCode(string $code): string
    {
        $cleaned = preg_replace('/\s+/', '', trim($code)) ?? '';
        if ($cleaned === '') {
            return '';
        }

        if ($cleaned[0] !== '+') {
            $cleaned = '+' . ltrim($cleaned, '+0');
        }

        return $cleaned;
    }

    public static function normalizePhone(string $phone): string
    {
        return preg_replace('/[\s\-\(\)\.]+/', '', trim($phone)) ?? '';
    }

    public static function isValidCountryCode(string $code): bool
    {
        return preg_match('/^\+[1-9][0-9]{0,3}$/', $code) === 1;
    }

    public static function isValidPhone(string $phone): bool
    {
        return preg_match('/^[0-9]{6,15}$/', $phone) === 1;
    }

    public function duplicateExists(string $countryCode, string $phone, ?int $excludeId = null): bool
    {
        $builder = $this->db->table($this->table)
            ->where('country_code', $countryCode)
            ->where('phone', $phone);

        if ($excludeId !== null) {
            $builder->where('id !=', $excludeId);
        }

        return $builder->countAllResults() > 0;
    }

    /**
     * Fetches a single lead with creator and status metadata (without scoping; caller enforces access).
     */
    public function findWithDetails(int $id): ?array
    {
        $row = $this->db->table('leads l')
            ->select(
                'l.id, l.name, l.country_code, l.phone, l.status_id, l.created_by, l.created_at, l.updated_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ls.is_active AS status_is_active, ' .
                'u.name AS creator_name, u.email AS creator_email'
            )
            ->join('lead_statuses ls', 'ls.id = l.status_id', 'left')
            ->join('users u', 'u.id = l.created_by', 'left')
            ->where('l.id', $id)
            ->get()
            ->getRowArray();

        return $row ? $this->castLeadRow($row) : null;
    }

    /**
     * Server-side paginated lead list strictly scoped by user role & ownership.
     *
     * @param array<string, mixed> $authUser
     * @param array<string, mixed> $filters
     * @return array{data: list<array<string, mixed>>, pagination: array<string, int>}
     */
    public function getPaginatedLeads(array $authUser, array $filters, int $page, int $perPage): array
    {
        $page    = max(1, $page);
        $perPage = min(100, max(1, $perPage));
        $offset  = ($page - 1) * $perPage;

        $countBuilder = $this->db->table('leads l');
        $this->applyScopedFilters($countBuilder, $authUser, $filters);
        $totalRecords = (int) $countBuilder->countAllResults();
        $totalPages   = $totalRecords > 0 ? (int) ceil($totalRecords / $perPage) : 1;

        $builder = $this->baseSelectBuilder();
        $this->applyScopedFilters($builder, $authUser, $filters);

        $rows = $builder
            ->orderBy('l.updated_at', 'DESC')
            ->orderBy('l.id', 'DESC')
            ->limit($perPage, $offset)
            ->get()
            ->getResultArray();

        $rows = array_map([$this, 'castLeadRow'], $rows);

        return [
            'data'       => $rows,
            'pagination' => [
                'current_page'  => $page,
                'per_page'      => $perPage,
                'total_records' => $totalRecords,
                'total_pages'   => $totalPages,
            ],
        ];
    }

    /**
     * Returns all matching leads without pagination (used for Admin CSV export).
     *
     * @param array<string, mixed> $authUser
     * @param array<string, mixed> $filters
     * @return list<array<string, mixed>>
     */
    public function getAllFilteredLeads(array $authUser, array $filters): array
    {
        $builder = $this->baseSelectBuilder();
        $this->applyScopedFilters($builder, $authUser, $filters);

        $rows = $builder
            ->orderBy('l.id', 'DESC')
            ->get()
            ->getResultArray();

        return array_map([$this, 'castLeadRow'], $rows);
    }

    /**
     * Returns recent leads scoped to the authenticated user.
     *
     * @param array<string, mixed> $authUser
     * @return list<array<string, mixed>>
     */
    public function getRecentLeads(array $authUser, int $limit = 8): array
    {
        $builder = $this->baseSelectBuilder();
        $this->applyScopedFilters($builder, $authUser, []);

        $rows = $builder
            ->orderBy('l.updated_at', 'DESC')
            ->orderBy('l.id', 'DESC')
            ->limit($limit)
            ->get()
            ->getResultArray();

        return array_map([$this, 'castLeadRow'], $rows);
    }

    /**
     * Returns total leads count and status-wise breakdown scoped to the authenticated user.
     *
     * @param array<string, mixed> $authUser
     * @return array{total_leads: int, status_counts: list<array<string, mixed>>}
     */
    public function getDashboardStats(array $authUser): array
    {
        $totalBuilder = $this->db->table('leads l');
        if (($authUser['role'] ?? 'user') !== 'admin') {
            $totalBuilder->where('l.created_by', (int) $authUser['id']);
        }
        $totalLeads = (int) $totalBuilder->countAllResults();

        $statuses = $this->db->table('lead_statuses')
            ->select('id AS status_id, name AS status_name, color, is_active, sort_order')
            ->orderBy('sort_order', 'ASC')
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        $countsBuilder = $this->db->table('leads l')
            ->select('l.status_id, COUNT(*) AS cnt')
            ->groupBy('l.status_id');
        if (($authUser['role'] ?? 'user') !== 'admin') {
            $countsBuilder->where('l.created_by', (int) $authUser['id']);
        }

        $countMap = [];
        foreach ($countsBuilder->get()->getResultArray() as $row) {
            $countMap[(int) $row['status_id']] = (int) $row['cnt'];
        }

        $statusCounts = [];
        foreach ($statuses as $status) {
            $sid   = (int) $status['status_id'];
            $count = $countMap[$sid] ?? 0;

            // Show all active statuses, or inactive statuses if they still have leads
            if ((int) $status['is_active'] === 1 || $count > 0) {
                $statusCounts[] = [
                    'status_id'   => $sid,
                    'status_name' => $status['status_name'],
                    'color'       => $status['color'],
                    'is_active'   => (int) $status['is_active'],
                    'count'       => $count,
                ];
            }
        }

        return [
            'total_leads'   => $totalLeads,
            'status_counts' => $statusCounts,
        ];
    }

    /**
     * @return \CodeIgniter\Database\BaseBuilder
     */
    private function baseSelectBuilder()
    {
        return $this->db->table('leads l')
            ->select(
                'l.id, l.name, l.country_code, l.phone, l.status_id, l.created_by, l.created_at, l.updated_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ls.is_active AS status_is_active, ' .
                'u.name AS creator_name, u.email AS creator_email, ' .
                '(SELECT COUNT(*) FROM lead_updates lu WHERE lu.lead_id = l.id) AS updates_count, ' .
                '(SELECT lu2.next_interaction_date FROM lead_updates lu2 WHERE lu2.lead_id = l.id AND lu2.next_interaction_date IS NOT NULL ORDER BY lu2.id DESC LIMIT 1) AS next_interaction_date'
            )
            ->join('lead_statuses ls', 'ls.id = l.status_id', 'left')
            ->join('users u', 'u.id = l.created_by', 'left');
    }

    /**
     * Enforces mandatory ownership restriction for non-admin users plus search/status filters.
     *
     * @param \CodeIgniter\Database\BaseBuilder $builder
     * @param array<string, mixed>              $authUser
     * @param array<string, mixed>              $filters
     */
    private function applyScopedFilters($builder, array $authUser, array $filters): void
    {
        if (($authUser['role'] ?? 'user') !== 'admin') {
            $builder->where('l.created_by', (int) $authUser['id']);
        } elseif (! empty($filters['created_by'])) {
            $builder->where('l.created_by', (int) $filters['created_by']);
        }

        if (! empty($filters['status_id'])) {
            $builder->where('l.status_id', (int) $filters['status_id']);
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $normalizedPhoneSearch = self::normalizePhone($search);
            $builder->groupStart()
                ->like('l.name', $search)
                ->orLike('l.phone', $search)
                ->orLike(new RawSql('CONCAT(l.country_code, l.phone)'), str_replace(' ', '', $search))
                ->orLike(new RawSql("CONCAT(l.country_code, ' ', l.phone)"), $search);

            if ($normalizedPhoneSearch !== '' && $normalizedPhoneSearch !== $search) {
                $builder->orLike('l.phone', $normalizedPhoneSearch);
            }

            $builder->groupEnd();
        }
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function castLeadRow(array $row): array
    {
        $row['id']               = (int) $row['id'];
        $row['status_id']        = (int) $row['status_id'];
        $row['created_by']       = (int) $row['created_by'];
        $row['status_is_active'] = isset($row['status_is_active']) ? (int) $row['status_is_active'] : 1;
        if (isset($row['updates_count'])) {
            $row['updates_count'] = (int) $row['updates_count'];
        }

        return $row;
    }
}
