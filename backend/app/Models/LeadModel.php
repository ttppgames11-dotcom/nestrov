<?php

namespace App\Models;

use CodeIgniter\Database\RawSql;
use CodeIgniter\Model;

class LeadModel extends Model
{
    public const PRIORITIES = ['low', 'medium', 'high'];

    public const SOURCES = [
        'Website',
        'Referral',
        'LinkedIn',
        'Cold Call',
        'Campaign',
        'Partner',
        'Other',
    ];

    protected $table            = 'leads';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'name',
        'email',
        'company',
        'job_title',
        'country_code',
        'phone',
        'status_id',
        'priority',
        'source',
        'deal_value',
        'city',
        'notes',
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
                'l.id, l.name, l.email, l.company, l.job_title, l.country_code, l.phone, l.status_id, ' .
                'l.priority, l.source, l.deal_value, l.city, l.notes, l.created_by, l.created_at, l.updated_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ls.is_active AS status_is_active, ' .
                'u.name AS creator_name, u.email AS creator_email, ' .
                '(SELECT COUNT(*) FROM lead_updates lu WHERE lu.lead_id = l.id) AS updates_count, ' .
                '(SELECT lu2.next_interaction_date FROM lead_updates lu2 WHERE lu2.lead_id = l.id AND lu2.next_interaction_date IS NOT NULL ORDER BY lu2.id DESC LIMIT 1) AS next_interaction_date'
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
        $this->applySorting($builder, $filters);

        $rows = $builder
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
     * Returns all matching leads without pagination (used for Admin export).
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
     * Returns scoped dashboard analytics: counts, pipeline value, conversion, source, priority, and 14-day trend.
     *
     * @param array<string, mixed> $authUser
     * @return array<string, mixed>
     */
    public function getDashboardStats(array $authUser): array
    {
        $isAdmin = ($authUser['role'] ?? 'user') === 'admin';
        $userId  = (int) ($authUser['id'] ?? 0);

        $summaryBuilder = $this->db->table('leads l')
            ->select(
                'COUNT(*) AS total_leads, ' .
                'COALESCE(SUM(l.deal_value), 0) AS total_pipeline_value, ' .
                "SUM(CASE WHEN l.priority = 'high' THEN 1 ELSE 0 END) AS high_priority_count"
            );
        if (! $isAdmin) {
            $summaryBuilder->where('l.created_by', $userId);
        }
        $summaryRow = $summaryBuilder->get()->getRowArray() ?? [];

        $totalLeads         = (int) ($summaryRow['total_leads'] ?? 0);
        $totalPipelineValue = (float) ($summaryRow['total_pipeline_value'] ?? 0);
        $highPriorityCount  = (int) ($summaryRow['high_priority_count'] ?? 0);

        $statuses = $this->db->table('lead_statuses')
            ->select('id AS status_id, name AS status_name, color, is_active, sort_order')
            ->orderBy('sort_order', 'ASC')
            ->orderBy('id', 'ASC')
            ->get()
            ->getResultArray();

        $countsBuilder = $this->db->table('leads l')
            ->select('l.status_id, COUNT(*) AS cnt, COALESCE(SUM(l.deal_value), 0) AS value_sum')
            ->groupBy('l.status_id');
        if (! $isAdmin) {
            $countsBuilder->where('l.created_by', $userId);
        }

        $countMap = [];
        foreach ($countsBuilder->get()->getResultArray() as $row) {
            $countMap[(int) $row['status_id']] = [
                'count'      => (int) $row['cnt'],
                'deal_value' => (float) $row['value_sum'],
            ];
        }

        $statusCounts   = [];
        $convertedCount = 0;
        $wonValue       = 0.0;

        foreach ($statuses as $status) {
            $sid   = (int) $status['status_id'];
            $entry = $countMap[$sid] ?? ['count' => 0, 'deal_value' => 0.0];

            if (mb_strtolower((string) $status['status_name']) === 'converted') {
                $convertedCount += $entry['count'];
                $wonValue       += $entry['deal_value'];
            }

            if ((int) $status['is_active'] === 1 || $entry['count'] > 0) {
                $statusCounts[] = [
                    'status_id'   => $sid,
                    'status_name' => $status['status_name'],
                    'color'       => $status['color'],
                    'is_active'   => (int) $status['is_active'],
                    'count'       => $entry['count'],
                    'deal_value'  => round($entry['deal_value'], 2),
                ];
            }
        }

        $conversionRate = $totalLeads > 0 ? round(($convertedCount / $totalLeads) * 100, 1) : 0.0;

        // Source breakdown
        $sourceBuilder = $this->db->table('leads l')
            ->select("COALESCE(NULLIF(TRIM(l.source), ''), 'Unspecified') AS source_name, COUNT(*) AS cnt, COALESCE(SUM(l.deal_value), 0) AS value_sum")
            ->groupBy('source_name')
            ->orderBy('cnt', 'DESC');
        if (! $isAdmin) {
            $sourceBuilder->where('l.created_by', $userId);
        }
        $sourceCounts = array_map(static fn ($r) => [
            'source'     => (string) $r['source_name'],
            'count'      => (int) $r['cnt'],
            'deal_value' => round((float) $r['value_sum'], 2),
        ], $sourceBuilder->get()->getResultArray());

        // Priority breakdown
        $priorityBuilder = $this->db->table('leads l')
            ->select('l.priority, COUNT(*) AS cnt, COALESCE(SUM(l.deal_value), 0) AS value_sum')
            ->groupBy('l.priority');
        if (! $isAdmin) {
            $priorityBuilder->where('l.created_by', $userId);
        }
        $priorityMap = [];
        foreach ($priorityBuilder->get()->getResultArray() as $pr) {
            $priorityMap[(string) $pr['priority']] = [
                'count'      => (int) $pr['cnt'],
                'deal_value' => round((float) $pr['value_sum'], 2),
            ];
        }
        $priorityCounts = [];
        foreach (['high', 'medium', 'low'] as $pKey) {
            $priorityCounts[] = [
                'priority'   => $pKey,
                'count'      => $priorityMap[$pKey]['count'] ?? 0,
                'deal_value' => $priorityMap[$pKey]['deal_value'] ?? 0.0,
            ];
        }

        // 14-day trend (leads created + activities logged per day)
        $startDate = date('Y-m-d', strtotime('-13 days'));

        $leadsByDayBuilder = $this->db->table('leads l')
            ->select('DATE(l.created_at) AS d, COUNT(*) AS cnt')
            ->where('l.created_at >=', $startDate . ' 00:00:00')
            ->groupBy(new RawSql('DATE(l.created_at)'));
        if (! $isAdmin) {
            $leadsByDayBuilder->where('l.created_by', $userId);
        }
        $leadsDayMap = [];
        foreach ($leadsByDayBuilder->get()->getResultArray() as $r) {
            $leadsDayMap[(string) $r['d']] = (int) $r['cnt'];
        }

        $actsByDayBuilder = $this->db->table('lead_updates lu')
            ->select('DATE(lu.created_at) AS d, COUNT(*) AS cnt')
            ->join('leads l', 'l.id = lu.lead_id', 'inner')
            ->where('lu.created_at >=', $startDate . ' 00:00:00')
            ->groupBy(new RawSql('DATE(lu.created_at)'));
        if (! $isAdmin) {
            $actsByDayBuilder->where('l.created_by', $userId);
        }
        $actsDayMap = [];
        foreach ($actsByDayBuilder->get()->getResultArray() as $r) {
            $actsDayMap[(string) $r['d']] = (int) $r['cnt'];
        }

        $dailyTrend = [];
        for ($i = 13; $i >= 0; $i--) {
            $dayStr       = date('Y-m-d', strtotime("-{$i} days"));
            $dailyTrend[] = [
                'date'       => $dayStr,
                'label'      => date('M j', strtotime($dayStr)),
                'leads'      => $leadsDayMap[$dayStr] ?? 0,
                'activities' => $actsDayMap[$dayStr] ?? 0,
            ];
        }

        return [
            'total_leads'          => $totalLeads,
            'total_pipeline_value' => round($totalPipelineValue, 2),
            'won_value'            => round($wonValue, 2),
            'converted_count'      => $convertedCount,
            'conversion_rate'      => $conversionRate,
            'high_priority_count'  => $highPriorityCount,
            'status_counts'        => $statusCounts,
            'source_counts'        => $sourceCounts,
            'priority_counts'      => $priorityCounts,
            'daily_trend'          => $dailyTrend,
        ];
    }

    /**
     * @return \CodeIgniter\Database\BaseBuilder
     */
    private function baseSelectBuilder()
    {
        return $this->db->table('leads l')
            ->select(
                'l.id, l.name, l.email, l.company, l.job_title, l.country_code, l.phone, l.status_id, ' .
                'l.priority, l.source, l.deal_value, l.city, l.notes, l.created_by, l.created_at, l.updated_at, ' .
                'ls.name AS status_name, ls.color AS status_color, ls.is_active AS status_is_active, ' .
                'u.name AS creator_name, u.email AS creator_email, ' .
                '(SELECT COUNT(*) FROM lead_updates lu WHERE lu.lead_id = l.id) AS updates_count, ' .
                '(SELECT lu2.next_interaction_date FROM lead_updates lu2 WHERE lu2.lead_id = l.id AND lu2.next_interaction_date IS NOT NULL ORDER BY lu2.id DESC LIMIT 1) AS next_interaction_date'
            )
            ->join('lead_statuses ls', 'ls.id = l.status_id', 'left')
            ->join('users u', 'u.id = l.created_by', 'left');
    }

    /**
     * Enforces mandatory ownership restriction for non-admin users plus search/status/priority/source filters.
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

        $priority = strtolower(trim((string) ($filters['priority'] ?? '')));
        if (in_array($priority, self::PRIORITIES, true)) {
            $builder->where('l.priority', $priority);
        }

        $source = trim((string) ($filters['source'] ?? ''));
        if ($source !== '') {
            $builder->where('l.source', $source);
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $normalizedPhoneSearch = self::normalizePhone($search);
            $builder->groupStart()
                ->like('l.name', $search)
                ->orLike('l.phone', $search)
                ->orLike('l.company', $search)
                ->orLike('l.email', $search)
                ->orLike('l.city', $search)
                ->orLike(new RawSql('CONCAT(l.country_code, l.phone)'), str_replace(' ', '', $search))
                ->orLike(new RawSql("CONCAT(l.country_code, ' ', l.phone)"), $search);

            if ($normalizedPhoneSearch !== '' && $normalizedPhoneSearch !== $search) {
                $builder->orLike('l.phone', $normalizedPhoneSearch);
            }

            $builder->groupEnd();
        }
    }

    /**
     * @param \CodeIgniter\Database\BaseBuilder $builder
     * @param array<string, mixed>              $filters
     */
    private function applySorting($builder, array $filters): void
    {
        $sortBy  = (string) ($filters['sort_by'] ?? 'updated_at');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'ASC' : 'DESC';

        switch ($sortBy) {
            case 'name':
                $builder->orderBy('l.name', $sortDir)->orderBy('l.id', 'DESC');
                break;
            case 'deal_value':
                $builder->orderBy('l.deal_value', $sortDir)->orderBy('l.id', 'DESC');
                break;
            case 'priority':
                $builder->orderBy(new RawSql("FIELD(l.priority, 'low', 'medium', 'high')"), $sortDir, false)
                    ->orderBy('l.updated_at', 'DESC');
                break;
            case 'created_at':
                $builder->orderBy('l.created_at', $sortDir)->orderBy('l.id', $sortDir);
                break;
            case 'next_interaction_date':
                $builder->orderBy('next_interaction_date', $sortDir)->orderBy('l.updated_at', 'DESC');
                break;
            case 'updated_at':
            default:
                $builder->orderBy('l.updated_at', $sortDir)->orderBy('l.id', 'DESC');
                break;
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
        $row['deal_value']       = ($row['deal_value'] !== null && $row['deal_value'] !== '') ? (float) $row['deal_value'] : null;
        if (isset($row['updates_count'])) {
            $row['updates_count'] = (int) $row['updates_count'];
        }

        return $row;
    }
}
