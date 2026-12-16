<?php

namespace App\Models;

use CodeIgniter\Model;

class UserModel extends Model
{
    protected $table            = 'users';
    protected $primaryKey       = 'id';
    protected $useAutoIncrement = true;
    protected $returnType       = 'array';
    protected $useSoftDeletes   = false;
    protected $protectFields    = true;
    protected $allowedFields    = [
        'name',
        'email',
        'password_hash',
        'role',
        'is_active',
    ];

    protected $useTimestamps = true;
    protected $dateFormat    = 'datetime';
    protected $createdField  = 'created_at';
    protected $updatedField  = 'updated_at';

    public function findByEmail(string $email): ?array
    {
        $row = $this->where('email', strtolower(trim($email)))->first();

        return $row ?: null;
    }

    /**
     * Returns sanitized user record (without password_hash) with lead count.
     */
    public function findSanitized(int $id): ?array
    {
        $row = $this->db->table('users u')
            ->select('u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.updated_at, COUNT(l.id) AS leads_count')
            ->join('leads l', 'l.created_by = u.id', 'left')
            ->where('u.id', $id)
            ->groupBy('u.id')
            ->get()
            ->getRowArray();

        if (! $row) {
            return null;
        }

        $row['id']          = (int) $row['id'];
        $row['is_active']   = (int) $row['is_active'];
        $row['leads_count'] = (int) $row['leads_count'];

        return $row;
    }

    /**
     * Lists users for Admin user management with filters and pagination.
     *
     * @param array<string, mixed> $filters
     * @return array{data: list<array<string, mixed>>, pagination: array<string, int>}
     */
    public function getPaginatedUsers(array $filters, int $page, int $perPage): array
    {
        $page    = max(1, $page);
        $perPage = min(100, max(1, $perPage));
        $offset  = ($page - 1) * $perPage;

        $base = $this->db->table('users u');
        $this->applyFilters($base, $filters);

        $totalRecords = (int) $base->countAllResults(false);
        $totalPages   = $totalRecords > 0 ? (int) ceil($totalRecords / $perPage) : 1;

        $dataBuilder = $this->db->table('users u')
            ->select('u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.updated_at, COUNT(l.id) AS leads_count')
            ->join('leads l', 'l.created_by = u.id', 'left');
        $this->applyFilters($dataBuilder, $filters);

        $rows = $dataBuilder
            ->groupBy('u.id')
            ->orderBy('u.id', 'DESC')
            ->limit($perPage, $offset)
            ->get()
            ->getResultArray();

        foreach ($rows as &$row) {
            $row['id']          = (int) $row['id'];
            $row['is_active']   = (int) $row['is_active'];
            $row['leads_count'] = (int) $row['leads_count'];
        }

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
     * @param \CodeIgniter\Database\BaseBuilder $builder
     * @param array<string, mixed>              $filters
     */
    private function applyFilters($builder, array $filters): void
    {
        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $builder->groupStart()
                ->like('u.name', $search)
                ->orLike('u.email', $search)
                ->groupEnd();
        }

        $role = trim((string) ($filters['role'] ?? ''));
        if (in_array($role, ['admin', 'user'], true)) {
            $builder->where('u.role', $role);
        }

        if (isset($filters['is_active']) && $filters['is_active'] !== '' && $filters['is_active'] !== null) {
            $builder->where('u.is_active', (int) $filters['is_active']);
        }
    }
}
