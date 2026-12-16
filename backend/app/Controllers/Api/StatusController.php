<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Models\LeadStatusModel;
use CodeIgniter\HTTP\ResponseInterface;

class StatusController extends BaseApiController
{
    private const ALLOWED_COLORS = [
        'primary',
        'secondary',
        'success',
        'danger',
        'warning',
        'info',
        'dark',
    ];

    public function index(): ResponseInterface
    {
        $activeParam = $this->request->getGet('active');
        $activeOnly  = ! AuthContext::isAdmin() || $activeParam === '1' || $activeParam === 'true';

        $statusModel = new LeadStatusModel();
        $statuses    = $statusModel->getStatuses($activeOnly, $this->authUser());

        return $this->success(['statuses' => $statuses], 'Lead statuses retrieved.');
    }

    public function create(): ResponseInterface
    {
        $input = $this->getJsonInput();
        $data  = $this->validateStatusInput($input);

        if (isset($data['errors'])) {
            return $this->validationError($data['errors']);
        }

        $statusModel = new LeadStatusModel();
        $id          = $statusModel->insert($data['payload']);
        $status      = $statusModel->find($id);

        return $this->success(['status' => $this->castStatus($status)], 'Lead status created.', 201);
    }

    public function update(int $id): ResponseInterface
    {
        $statusModel = new LeadStatusModel();
        $existing    = $statusModel->find($id);

        if (! $existing) {
            return $this->notFound('Lead status not found.');
        }

        $input = $this->getJsonInput();
        $data  = $this->validateStatusInput($input, $id);

        if (isset($data['errors'])) {
            return $this->validationError($data['errors']);
        }

        $statusModel->update($id, $data['payload']);
        $updated = $statusModel->find($id);

        return $this->success(['status' => $this->castStatus($updated)], 'Lead status updated.');
    }

    public function toggle(int $id): ResponseInterface
    {
        $statusModel = new LeadStatusModel();
        $existing    = $statusModel->find($id);

        if (! $existing) {
            return $this->notFound('Lead status not found.');
        }

        $newState = ((int) $existing['is_active'] === 1) ? 0 : 1;
        $statusModel->update($id, ['is_active' => $newState]);
        $updated = $statusModel->find($id);

        return $this->success(
            ['status' => $this->castStatus($updated)],
            $newState === 1 ? 'Lead status activated.' : 'Lead status deactivated.'
        );
    }

    public function delete(int $id): ResponseInterface
    {
        $statusModel = new LeadStatusModel();
        $existing    = $statusModel->find($id);

        if (! $existing) {
            return $this->notFound('Lead status not found.');
        }

        $refs = $statusModel->getReferenceCounts($id);
        if ($refs['total'] > 0) {
            return $this->error(
                sprintf(
                    'Cannot delete status "%s" because it is referenced by %d lead(s) and %d history entry/entries. Please deactivate it instead.',
                    $existing['name'],
                    $refs['leads'],
                    $refs['updates']
                ),
                409
            );
        }

        $statusModel->delete($id);

        return $this->success(null, 'Lead status deleted.');
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    private function validateStatusInput(array $input, ?int $excludeId = null): array
    {
        $name      = trim((string) ($input['name'] ?? ''));
        $color     = strtolower(trim((string) ($input['color'] ?? 'secondary')));
        $sortOrder = isset($input['sort_order']) ? (int) $input['sort_order'] : 0;
        $isActive  = isset($input['is_active']) ? ((int) (bool) $input['is_active']) : 1;

        $errors = [];
        if ($name === '') {
            $errors['name'] = 'Status name is required.';
        } elseif (mb_strlen($name) < 2 || mb_strlen($name) > 60) {
            $errors['name'] = 'Status name must be between 2 and 60 characters.';
        } else {
            $statusModel = new LeadStatusModel();
            $all         = $statusModel->findAll();
            foreach ($all as $row) {
                if ((int) $row['id'] !== $excludeId && mb_strtolower(trim((string) $row['name'])) === mb_strtolower($name)) {
                    $errors['name'] = 'A lead status with this name already exists.';
                    break;
                }
            }
        }

        if (! in_array($color, self::ALLOWED_COLORS, true)) {
            $errors['color'] = 'Invalid badge color selected.';
        }

        if ($errors !== []) {
            return ['errors' => $errors];
        }

        return [
            'payload' => [
                'name'       => $name,
                'color'      => $color,
                'sort_order' => $sortOrder,
                'is_active'  => $isActive,
            ],
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function castStatus(array $row): array
    {
        $row['id']         = (int) $row['id'];
        $row['is_active']  = (int) $row['is_active'];
        $row['sort_order'] = (int) $row['sort_order'];

        return $row;
    }
}
