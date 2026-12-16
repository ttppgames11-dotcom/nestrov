<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Models\LeadModel;
use App\Models\LeadStatusModel;
use App\Models\LeadUpdateModel;
use CodeIgniter\HTTP\ResponseInterface;
use Config\Database;
use DateTime;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Throwable;

class LeadController extends BaseApiController
{
    public function index(): ResponseInterface
    {
        $filters = [
            'search'     => (string) ($this->request->getGet('search') ?? ''),
            'status_id'  => $this->request->getGet('status_id'),
            'priority'   => (string) ($this->request->getGet('priority') ?? ''),
            'source'     => (string) ($this->request->getGet('source') ?? ''),
            'created_by' => $this->request->getGet('created_by'),
            'sort_by'    => (string) ($this->request->getGet('sort_by') ?? 'updated_at'),
            'sort_dir'   => (string) ($this->request->getGet('sort_dir') ?? 'desc'),
        ];

        $page    = max(1, (int) ($this->request->getGet('page') ?? 1));
        $perPage = min(100, max(1, (int) ($this->request->getGet('per_page') ?? 10)));

        $leadModel = new LeadModel();
        $result    = $leadModel->getPaginatedLeads($this->authUser(), $filters, $page, $perPage);

        return $this->success([
            'leads'      => $result['data'],
            'pagination' => $result['pagination'],
        ], 'Leads retrieved.');
    }

    public function show(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $lead      = $leadModel->findWithDetails($id);

        if (! $lead) {
            return $this->notFound('Lead not found.');
        }

        if (! $this->canAccessLead($lead)) {
            return $this->forbidden('You do not have permission to view this lead.');
        }

        $activityType = strtolower(trim((string) ($this->request->getGet('activity_type') ?? '')));
        $updateModel  = new LeadUpdateModel();
        $updates      = $updateModel->getByLeadId($id, $activityType);

        return $this->success([
            'lead'    => $lead,
            'updates' => $updates,
        ], 'Lead details retrieved.');
    }

    public function create(): ResponseInterface
    {
        $input     = $this->getJsonInput();
        $validated = $this->validateLeadInput($input);

        if (isset($validated['errors'])) {
            return $this->validationError($validated['errors']);
        }

        $leadModel = new LeadModel();
        $payload   = $validated['payload'] + ['created_by' => AuthContext::id()];

        $newId = (int) $leadModel->insert($payload);
        $lead  = $leadModel->findWithDetails($newId);

        return $this->success(['lead' => $lead], 'Lead created successfully.', 201);
    }

    public function update(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $existing  = $leadModel->findWithDetails($id);

        if (! $existing) {
            return $this->notFound('Lead not found.');
        }

        if (! $this->canAccessLead($existing)) {
            return $this->forbidden('You do not have permission to edit this lead.');
        }

        $input     = $this->getJsonInput();
        $validated = $this->validateLeadInput($input, $id, (int) $existing['status_id']);

        if (isset($validated['errors'])) {
            return $this->validationError($validated['errors']);
        }

        $oldStatusId = (int) $existing['status_id'];
        $newStatusId = (int) $validated['payload']['status_id'];

        $db = Database::connect();
        $db->transBegin();

        try {
            $leadModel->update($id, $validated['payload']);

            if ($oldStatusId !== $newStatusId) {
                $this->logStatusTransition($id, $oldStatusId, $newStatusId, (string) ($existing['status_name'] ?? 'Previous'));
            }

            if ($db->transStatus() === false) {
                $db->transRollback();

                return $this->error('Failed to update lead.', 500);
            }

            $db->transCommit();
        } catch (Throwable $e) {
            $db->transRollback();

            return $this->error('Failed to update lead.', 500);
        }

        return $this->success(['lead' => $leadModel->findWithDetails($id)], 'Lead updated successfully.');
    }

    public function updateStatus(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $existing  = $leadModel->findWithDetails($id);

        if (! $existing) {
            return $this->notFound('Lead not found.');
        }

        if (! $this->canAccessLead($existing)) {
            return $this->forbidden('You do not have permission to edit this lead.');
        }

        $input    = $this->getJsonInput();
        $statusId = (int) ($input['status_id'] ?? 0);

        if ($statusId <= 0) {
            return $this->validationError(['status_id' => 'Lead status is required.']);
        }

        $statusModel = new LeadStatusModel();
        $status      = $statusModel->find($statusId);

        if (! $status) {
            return $this->validationError(['status_id' => 'Selected lead status does not exist.']);
        }

        $oldStatusId = (int) $existing['status_id'];
        if ((int) $status['is_active'] !== 1 && $statusId !== $oldStatusId) {
            return $this->validationError(['status_id' => 'Selected lead status is inactive.']);
        }

        if ($oldStatusId !== $statusId) {
            $db = Database::connect();
            $db->transBegin();
            try {
                $leadModel->update($id, ['status_id' => $statusId]);
                $this->logStatusTransition($id, $oldStatusId, $statusId, (string) ($existing['status_name'] ?? 'Previous'), (string) $status['name']);

                if ($db->transStatus() === false) {
                    $db->transRollback();

                    return $this->error('Failed to update lead status.', 500);
                }

                $db->transCommit();
            } catch (Throwable $e) {
                $db->transRollback();

                return $this->error('Failed to update lead status.', 500);
            }
        }

        $updateModel = new LeadUpdateModel();

        return $this->success([
            'lead'    => $leadModel->findWithDetails($id),
            'updates' => $updateModel->getByLeadId($id),
        ], 'Lead status updated.');
    }

    public function delete(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $existing  = $leadModel->find($id);

        if (! $existing) {
            return $this->notFound('Lead not found.');
        }

        if (! $this->canAccessLead($existing)) {
            return $this->forbidden('You do not have permission to delete this lead.');
        }

        $leadModel->delete($id);

        return $this->success(null, 'Lead deleted successfully.');
    }

    public function bulk(): ResponseInterface
    {
        $input  = $this->getJsonInput();
        $rawIds = $input['ids'] ?? [];
        $action = strtolower(trim((string) ($input['action'] ?? '')));

        if (! is_array($rawIds) || $rawIds === []) {
            return $this->validationError(['ids' => 'Select at least one lead.']);
        }

        $ids = array_values(array_unique(array_filter(array_map('intval', $rawIds), static fn ($id) => $id > 0)));
        if ($ids === []) {
            return $this->validationError(['ids' => 'No valid lead IDs provided.']);
        }

        if (! in_array($action, ['status', 'priority', 'delete'], true)) {
            return $this->validationError(['action' => 'Unsupported bulk action.']);
        }

        $leadModel = new LeadModel();
        $leads     = $leadModel->whereIn('id', $ids)->findAll();

        if (count($leads) !== count($ids)) {
            return $this->notFound('One or more selected leads no longer exist.');
        }

        foreach ($leads as $lead) {
            if (! $this->canAccessLead($lead)) {
                return $this->forbidden('You do not have permission to modify one or more selected leads.');
            }
        }

        if ($action === 'status') {
            $statusId    = (int) ($input['status_id'] ?? 0);
            $statusModel = new LeadStatusModel();
            $target      = $statusId > 0 ? $statusModel->find($statusId) : null;
            if (! $target || (int) $target['is_active'] !== 1) {
                return $this->validationError(['status_id' => 'Select an active target status.']);
            }

            $statusNames = [];
            foreach ($statusModel->findAll() as $st) {
                $statusNames[(int) $st['id']] = (string) $st['name'];
            }

            $db = Database::connect();
            $db->transBegin();
            try {
                foreach ($leads as $lead) {
                    $oldStatusId = (int) $lead['status_id'];
                    if ($oldStatusId !== $statusId) {
                        $leadModel->update((int) $lead['id'], ['status_id' => $statusId]);
                        $this->logStatusTransition(
                            (int) $lead['id'],
                            $oldStatusId,
                            $statusId,
                            $statusNames[$oldStatusId] ?? 'Previous',
                            (string) $target['name']
                        );
                    }
                }
                if ($db->transStatus() === false) {
                    $db->transRollback();

                    return $this->error('Bulk stage update failed.', 500);
                }
                $db->transCommit();
            } catch (Throwable $e) {
                $db->transRollback();

                return $this->error('Bulk stage update failed.', 500);
            }

            return $this->success(['affected' => count($leads)], sprintf('Moved %d lead(s) to %s.', count($leads), $target['name']));
        }

        if ($action === 'priority') {
            $priority = strtolower(trim((string) ($input['priority'] ?? '')));
            if (! in_array($priority, LeadModel::PRIORITIES, true)) {
                return $this->validationError(['priority' => 'Select a valid priority (low, medium, high).']);
            }

            $leadModel->whereIn('id', $ids)->set(['priority' => $priority])->update();

            return $this->success(['affected' => count($leads)], sprintf('Updated priority to %s for %d lead(s).', ucfirst($priority), count($leads)));
        }

        // delete
        $leadModel->whereIn('id', $ids)->delete();

        return $this->success(['affected' => count($leads)], sprintf('Deleted %d lead(s).', count($leads)));
    }

    public function addUpdate(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $existing  = $leadModel->find($id);

        if (! $existing) {
            return $this->notFound('Lead not found.');
        }

        if (! $this->canAccessLead($existing)) {
            return $this->forbidden('You do not have permission to update this lead.');
        }

        $input               = $this->getJsonInput();
        $statusId            = (int) ($input['status_id'] ?? 0);
        $activityType        = strtolower(trim((string) ($input['activity_type'] ?? 'note')));
        $message             = trim((string) ($input['message'] ?? ''));
        $nextInteractionDate = trim((string) ($input['next_interaction_date'] ?? ''));

        if (! in_array($activityType, LeadUpdateModel::ACTIVITY_TYPES, true)) {
            $activityType = 'note';
        }

        $errors      = [];
        $statusModel = new LeadStatusModel();

        if ($statusId <= 0) {
            $errors['status_id'] = 'Lead status is required.';
        } else {
            $status = $statusModel->find($statusId);
            if (! $status) {
                $errors['status_id'] = 'Selected lead status does not exist.';
            } elseif ((int) $status['is_active'] !== 1 && $statusId !== (int) $existing['status_id']) {
                $errors['status_id'] = 'Selected lead status is inactive. Please choose an active status.';
            }
        }

        if ($message === '') {
            $errors['message'] = 'Follow-up note/message is required.';
        } elseif (mb_strlen($message) > 2000) {
            $errors['message'] = 'Message cannot exceed 2000 characters.';
        }

        $normalizedDate = null;
        if ($nextInteractionDate !== '') {
            $dt = DateTime::createFromFormat('Y-m-d', $nextInteractionDate);
            if (! $dt || $dt->format('Y-m-d') !== $nextInteractionDate) {
                $errors['next_interaction_date'] = 'Next interaction date must be a valid YYYY-MM-DD date.';
            } else {
                $normalizedDate = $nextInteractionDate;
            }
        }

        if ($errors !== []) {
            return $this->validationError($errors);
        }

        $db = Database::connect();
        $db->transBegin();

        try {
            $updateModel = new LeadUpdateModel();
            $updateId    = (int) $updateModel->insert([
                'lead_id'               => $id,
                'status_id'             => $statusId,
                'activity_type'         => $activityType,
                'message'               => $message,
                'next_interaction_date' => $normalizedDate,
                'created_by'            => AuthContext::id(),
                'created_at'            => date('Y-m-d H:i:s'),
            ]);

            $leadModel->update($id, ['status_id' => $statusId]);

            if ($db->transStatus() === false) {
                $db->transRollback();

                return $this->error('Failed to save follow-up update.', 500);
            }

            $db->transCommit();
        } catch (Throwable $e) {
            $db->transRollback();

            return $this->error('Failed to save follow-up update.', 500);
        }

        return $this->success([
            'update_id' => $updateId,
            'lead'      => $leadModel->findWithDetails($id),
            'updates'   => $updateModel->getByLeadId($id),
        ], 'Follow-up update added successfully.', 201);
    }

    public function import(): ResponseInterface
    {
        $file = $this->request->getFile('file');

        if (! $file || ! $file->isValid()) {
            return $this->validationError(['file' => 'Please upload a valid CSV or Excel (.xlsx) file.']);
        }

        $ext = strtolower($file->getClientExtension());
        if (! in_array($ext, ['csv', 'xlsx', 'xls'], true)) {
            return $this->validationError(['file' => 'Only .csv, .xlsx, and .xls files are supported.']);
        }

        if ($file->getSize() > 5 * 1024 * 1024) {
            return $this->validationError(['file' => 'File size must not exceed 5 MB.']);
        }

        try {
            $rows = $this->parseImportRows($file->getTempName(), $ext);
        } catch (Throwable $e) {
            return $this->validationError(['file' => 'Unable to parse the uploaded spreadsheet file.']);
        }

        if ($rows === []) {
            return $this->validationError(['file' => 'The uploaded file is empty or missing a header row.']);
        }

        $rawHeaders    = array_shift($rows);
        $rawHeaders[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) ($rawHeaders[0] ?? '')) ?? '';

        $colMap      = $this->mapImportHeaders($rawHeaders);
        $missingCols = [];
        foreach (['name', 'country_code', 'phone', 'status'] as $requiredCol) {
            if (! array_key_exists($requiredCol, $colMap)) {
                $missingCols[] = $requiredCol;
            }
        }

        if ($missingCols !== []) {
            return $this->validationError([
                'file' => 'Missing required columns: ' . implode(', ', $missingCols) . '. Required: name, country_code, phone, status.',
            ]);
        }

        $statusModel = new LeadStatusModel();
        $statusMap   = $statusModel->getActiveNameMap();
        $leadModel   = new LeadModel();

        $totalRows    = 0;
        $successCount = 0;
        $failedRows   = [];
        $seenPhones   = [];
        $rowNumber    = 1;

        foreach ($rows as $row) {
            $rowNumber++;

            if (! is_array($row) || count(array_filter($row, static fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }

            $totalRows++;

            $rawName        = trim((string) ($row[$colMap['name']] ?? ''));
            $rawCountryCode = trim((string) ($row[$colMap['country_code']] ?? ''));
            $rawPhone       = trim((string) ($row[$colMap['phone']] ?? ''));
            $rawStatus      = trim((string) ($row[$colMap['status']] ?? ''));
            $rawEmail       = isset($colMap['email']) ? strtolower(trim((string) ($row[$colMap['email']] ?? ''))) : '';
            $rawCompany     = isset($colMap['company']) ? trim((string) ($row[$colMap['company']] ?? '')) : '';
            $rawJobTitle    = isset($colMap['job_title']) ? trim((string) ($row[$colMap['job_title']] ?? '')) : '';
            $rawSource      = isset($colMap['source']) ? trim((string) ($row[$colMap['source']] ?? '')) : '';
            $rawPriority    = isset($colMap['priority']) ? strtolower(trim((string) ($row[$colMap['priority']] ?? ''))) : 'medium';
            $rawDealValue   = isset($colMap['deal_value']) ? trim((string) ($row[$colMap['deal_value']] ?? '')) : '';
            $rawCity        = isset($colMap['city']) ? trim((string) ($row[$colMap['city']] ?? '')) : '';
            $rawNotes       = isset($colMap['notes']) ? trim((string) ($row[$colMap['notes']] ?? '')) : '';

            $countryCode = LeadModel::normalizeCountryCode($rawCountryCode);
            $phone       = LeadModel::normalizePhone($rawPhone);

            $rowErrors = [];
            if ($rawName === '') {
                $rowErrors[] = 'Name is required.';
            } elseif (mb_strlen($rawName) < 2 || mb_strlen($rawName) > 150) {
                $rowErrors[] = 'Name must be between 2 and 150 characters.';
            }

            if ($countryCode === '') {
                $rowErrors[] = 'Country code is required.';
            } elseif (! LeadModel::isValidCountryCode($countryCode)) {
                $rowErrors[] = 'Invalid country code format (expected e.g. +91).';
            }

            if ($phone === '') {
                $rowErrors[] = 'Phone number is required.';
            } elseif (! LeadModel::isValidPhone($phone)) {
                $rowErrors[] = 'Phone must contain 6 to 15 digits.';
            }

            if ($rawEmail !== '' && ! filter_var($rawEmail, FILTER_VALIDATE_EMAIL)) {
                $rowErrors[] = 'Invalid email address.';
            }

            if ($rawPriority === '') {
                $rawPriority = 'medium';
            } elseif (! in_array($rawPriority, LeadModel::PRIORITIES, true)) {
                $rowErrors[] = 'Priority must be low, medium, or high.';
            }

            $dealValue = null;
            if ($rawDealValue !== '') {
                $cleanVal = str_replace([',', '$', ' '], '', $rawDealValue);
                if (! is_numeric($cleanVal) || (float) $cleanVal < 0) {
                    $rowErrors[] = 'Deal value must be a non-negative number.';
                } else {
                    $dealValue = round((float) $cleanVal, 2);
                }
            }

            $matchedStatus = null;
            if ($rawStatus === '') {
                $rowErrors[] = 'Status is required.';
            } else {
                $matchedStatus = $statusMap[mb_strtolower($rawStatus)] ?? null;
                if ($matchedStatus === null) {
                    $rowErrors[] = sprintf('Status "%s" does not match any active lead status.', $rawStatus);
                }
            }

            if ($countryCode !== '' && $phone !== '' && LeadModel::isValidCountryCode($countryCode) && LeadModel::isValidPhone($phone)) {
                $compositeKey = $countryCode . '|' . $phone;
                if (isset($seenPhones[$compositeKey])) {
                    $rowErrors[] = sprintf('Duplicate phone (%s %s) already appeared at row %d.', $countryCode, $phone, $seenPhones[$compositeKey]);
                } elseif ($leadModel->duplicateExists($countryCode, $phone)) {
                    $rowErrors[] = sprintf('Duplicate phone (%s %s) already exists in the database.', $countryCode, $phone);
                }
            }

            if ($rowErrors !== []) {
                $failedRows[] = [
                    'row'    => $rowNumber,
                    'data'   => [
                        'name'         => $rawName,
                        'country_code' => $rawCountryCode,
                        'phone'        => $rawPhone,
                        'status'       => $rawStatus,
                    ],
                    'errors' => $rowErrors,
                ];
                continue;
            }

            $leadModel->insert([
                'name'         => $rawName,
                'email'        => $rawEmail !== '' ? $rawEmail : null,
                'company'      => $rawCompany !== '' ? $rawCompany : null,
                'job_title'    => $rawJobTitle !== '' ? $rawJobTitle : null,
                'country_code' => $countryCode,
                'phone'        => $phone,
                'status_id'    => (int) $matchedStatus['id'],
                'priority'     => $rawPriority,
                'source'       => $rawSource !== '' ? $rawSource : null,
                'deal_value'   => $dealValue,
                'city'         => $rawCity !== '' ? $rawCity : null,
                'notes'        => $rawNotes !== '' ? $rawNotes : null,
                'created_by'   => AuthContext::id(),
            ]);

            $seenPhones[$countryCode . '|' . $phone] = $rowNumber;
            $successCount++;
        }

        return $this->success([
            'summary' => [
                'total_rows'    => $totalRows,
                'success_count' => $successCount,
                'failed_count'  => count($failedRows),
            ],
            'errors' => $failedRows,
        ], sprintf('Import processed: %d imported, %d failed.', $successCount, count($failedRows)));
    }

    public function export(): ResponseInterface
    {
        $filters = [
            'search'     => (string) ($this->request->getGet('search') ?? ''),
            'status_id'  => $this->request->getGet('status_id'),
            'priority'   => (string) ($this->request->getGet('priority') ?? ''),
            'source'     => (string) ($this->request->getGet('source') ?? ''),
            'created_by' => $this->request->getGet('created_by'),
        ];

        $format    = strtolower(trim((string) ($this->request->getGet('format') ?? 'csv')));
        $leadModel = new LeadModel();
        $leads     = $leadModel->getAllFilteredLeads($this->authUser(), $filters);

        $headers = [
            'Lead ID',
            'Name',
            'Email',
            'Company',
            'Job Title',
            'Country Code',
            'Phone',
            'Status',
            'Priority',
            'Source',
            'Deal Value',
            'City',
            'Notes',
            'Created By',
            'Created At',
            'Updated At',
        ];

        $rows = [];
        foreach ($leads as $lead) {
            $rows[] = [
                $lead['id'],
                $lead['name'],
                $lead['email'] ?? '',
                $lead['company'] ?? '',
                $lead['job_title'] ?? '',
                $lead['country_code'],
                $lead['phone'],
                $lead['status_name'] ?? '',
                ucfirst((string) ($lead['priority'] ?? 'medium')),
                $lead['source'] ?? '',
                $lead['deal_value'] !== null ? number_format((float) $lead['deal_value'], 2, '.', '') : '',
                $lead['city'] ?? '',
                $lead['notes'] ?? '',
                $lead['creator_name'] ?? '',
                $lead['created_at'],
                $lead['updated_at'],
            ];
        }

        $stamp = date('Y-m-d_His');

        if ($format === 'xlsx') {
            $binary = $this->buildXlsxContent($headers, $rows);

            return $this->response
                ->setStatusCode(200)
                ->setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                ->setHeader('Content-Disposition', 'attachment; filename="leads_export_' . $stamp . '.xlsx"')
                ->setBody($binary);
        }

        $csvContent = $this->buildCsvContent($headers, $rows);

        return $this->response
            ->setStatusCode(200)
            ->setHeader('Content-Type', 'text/csv; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="leads_export_' . $stamp . '.csv"')
            ->setBody($csvContent);
    }

    public function importTemplate(): ResponseInterface
    {
        $format  = strtolower(trim((string) ($this->request->getGet('format') ?? 'csv')));
        $headers = ['name', 'country_code', 'phone', 'status', 'email', 'company', 'job_title', 'priority', 'source', 'deal_value', 'city', 'notes'];
        $rows    = [
            ['Jane Doe', '+91', '9876501234', 'New', 'jane@acme.co', 'Acme Corp', 'VP Sales', 'high', 'Website', '12000', 'Mumbai', 'Interested in team rollout'],
            ['Mark Taylor', '+1', '4155550142', 'Contacted', 'mark@northline.io', 'Northline', 'Ops Lead', 'medium', 'LinkedIn', '8500', 'Austin', 'Follow up next week'],
        ];

        if ($format === 'xlsx') {
            return $this->response
                ->setStatusCode(200)
                ->setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                ->setHeader('Content-Disposition', 'attachment; filename="leads_import_template.xlsx"')
                ->setBody($this->buildXlsxContent($headers, $rows));
        }

        return $this->response
            ->setStatusCode(200)
            ->setHeader('Content-Type', 'text/csv; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="leads_import_template.csv"')
            ->setBody($this->buildCsvContent($headers, $rows));
    }

    /**
     * @param array<string, mixed> $lead
     */
    private function canAccessLead(array $lead): bool
    {
        return AuthContext::isAdmin() || (int) $lead['created_by'] === AuthContext::id();
    }

    private function logStatusTransition(
        int $leadId,
        int $oldStatusId,
        int $newStatusId,
        string $oldStatusName,
        string $newStatusName = ''
    ): void {
        if ($newStatusName === '') {
            $statusModel   = new LeadStatusModel();
            $targetStatus  = $statusModel->find($newStatusId);
            $newStatusName = (string) ($targetStatus['name'] ?? 'Updated stage');
        }

        $updateModel = new LeadUpdateModel();
        $updateModel->insert([
            'lead_id'               => $leadId,
            'status_id'             => $newStatusId,
            'activity_type'         => 'status_change',
            'message'               => sprintf('Stage changed from %s to %s.', $oldStatusName, $newStatusName),
            'next_interaction_date' => null,
            'created_by'            => AuthContext::id(),
            'created_at'            => date('Y-m-d H:i:s'),
        ]);
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    private function validateLeadInput(array $input, ?int $excludeLeadId = null, ?int $existingStatusId = null): array
    {
        $name        = trim((string) ($input['name'] ?? ''));
        $email       = strtolower(trim((string) ($input['email'] ?? '')));
        $company     = trim((string) ($input['company'] ?? ''));
        $jobTitle    = trim((string) ($input['job_title'] ?? ''));
        $countryCode = LeadModel::normalizeCountryCode((string) ($input['country_code'] ?? ''));
        $phone       = LeadModel::normalizePhone((string) ($input['phone'] ?? ''));
        $statusId    = (int) ($input['status_id'] ?? 0);
        $priority    = strtolower(trim((string) ($input['priority'] ?? 'medium')));
        $source      = trim((string) ($input['source'] ?? ''));
        $rawValue    = $input['deal_value'] ?? null;
        $city        = trim((string) ($input['city'] ?? ''));
        $notes       = trim((string) ($input['notes'] ?? ''));

        $errors = [];

        if ($name === '') {
            $errors['name'] = 'Lead name is required.';
        } elseif (mb_strlen($name) < 2 || mb_strlen($name) > 150) {
            $errors['name'] = 'Lead name must be between 2 and 150 characters.';
        }

        if ($email !== '' && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        }

        if (mb_strlen($company) > 150) {
            $errors['company'] = 'Company name cannot exceed 150 characters.';
        }

        if (mb_strlen($jobTitle) > 100) {
            $errors['job_title'] = 'Job title cannot exceed 100 characters.';
        }

        if ($countryCode === '') {
            $errors['country_code'] = 'Country code is required.';
        } elseif (! LeadModel::isValidCountryCode($countryCode)) {
            $errors['country_code'] = 'Country code must be in format like +91 or +1.';
        }

        if ($phone === '') {
            $errors['phone'] = 'Phone number is required.';
        } elseif (! LeadModel::isValidPhone($phone)) {
            $errors['phone'] = 'Phone number must contain 6 to 15 digits.';
        }

        if ($statusId <= 0) {
            $errors['status_id'] = 'Lead status is required.';
        } else {
            $statusModel = new LeadStatusModel();
            $status      = $statusModel->find($statusId);
            if (! $status) {
                $errors['status_id'] = 'Selected lead status does not exist.';
            } elseif ((int) $status['is_active'] !== 1 && $statusId !== $existingStatusId) {
                $errors['status_id'] = 'Selected lead status is inactive. Please select an active status.';
            }
        }

        if ($priority === '') {
            $priority = 'medium';
        } elseif (! in_array($priority, LeadModel::PRIORITIES, true)) {
            $errors['priority'] = 'Priority must be low, medium, or high.';
        }

        $dealValue = null;
        if ($rawValue !== null && trim((string) $rawValue) !== '') {
            if (! is_numeric($rawValue) || (float) $rawValue < 0) {
                $errors['deal_value'] = 'Deal value must be a non-negative number.';
            } else {
                $dealValue = round((float) $rawValue, 2);
            }
        }

        if (! isset($errors['country_code']) && ! isset($errors['phone'])) {
            $leadModel = new LeadModel();
            if ($leadModel->duplicateExists($countryCode, $phone, $excludeLeadId)) {
                $errors['phone'] = sprintf('A lead with phone number %s %s already exists.', $countryCode, $phone);
            }
        }

        if ($errors !== []) {
            return ['errors' => $errors];
        }

        return [
            'payload' => [
                'name'         => $name,
                'email'        => $email !== '' ? $email : null,
                'company'      => $company !== '' ? $company : null,
                'job_title'    => $jobTitle !== '' ? $jobTitle : null,
                'country_code' => $countryCode,
                'phone'        => $phone,
                'status_id'    => $statusId,
                'priority'     => $priority,
                'source'       => $source !== '' ? $source : null,
                'deal_value'   => $dealValue,
                'city'         => $city !== '' ? $city : null,
                'notes'        => $notes !== '' ? $notes : null,
            ],
        ];
    }

    /**
     * @return list<list<string|null>>
     */
    private function parseImportRows(string $filePath, string $ext): array
    {
        if ($ext === 'csv') {
            $handle = fopen($filePath, 'rb');
            if ($handle === false) {
                return [];
            }
            $rows = [];
            while (($row = fgetcsv($handle)) !== false) {
                $rows[] = $row;
            }
            fclose($handle);

            return $rows;
        }

        $spreadsheet = IOFactory::load($filePath);
        $sheet       = $spreadsheet->getActiveSheet();

        return $sheet->toArray(null, true, true, false);
    }

    /**
     * @param list<string|null> $rawHeaders
     * @return array<string, int>
     */
    private function mapImportHeaders(array $rawHeaders): array
    {
        $aliases = [
            'name'         => ['name', 'lead_name', 'full_name', 'customer_name'],
            'country_code' => ['country_code', 'countrycode', 'code', 'dial_code'],
            'phone'        => ['phone', 'phone_number', 'phonenumber', 'mobile', 'contact_number'],
            'status'       => ['status', 'lead_status', 'status_name'],
            'email'        => ['email', 'email_address'],
            'company'      => ['company', 'organization', 'company_name'],
            'job_title'    => ['job_title', 'title', 'role', 'designation'],
            'priority'     => ['priority', 'urgency'],
            'source'       => ['source', 'lead_source', 'channel'],
            'deal_value'   => ['deal_value', 'value', 'amount', 'estimated_value'],
            'city'         => ['city', 'location'],
            'notes'        => ['notes', 'note', 'comments'],
        ];

        $map = [];
        foreach ($rawHeaders as $idx => $header) {
            $normalized = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '_', (string) $header) ?? '', '_'));
            foreach ($aliases as $canonical => $acceptedNames) {
                if (! isset($map[$canonical]) && in_array($normalized, $acceptedNames, true)) {
                    $map[$canonical] = $idx;
                }
            }
        }

        return $map;
    }

    /**
     * @param list<string>             $headers
     * @param list<list<mixed>>        $rows
     */
    private function buildCsvContent(array $headers, array $rows): string
    {
        $stream = fopen('php://temp', 'r+');
        fputcsv($stream, $headers);
        foreach ($rows as $row) {
            fputcsv($stream, $row);
        }
        rewind($stream);
        $content = (string) stream_get_contents($stream);
        fclose($stream);

        return $content;
    }

    /**
     * @param list<string>             $headers
     * @param list<list<mixed>>        $rows
     */
    private function buildXlsxContent(array $headers, array $rows): string
    {
        $spreadsheet = new Spreadsheet();
        $sheet       = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Leads');

        $sheet->fromArray($headers, null, 'A1');
        if ($rows !== []) {
            $sheet->fromArray($rows, null, 'A2');
        }

        $highestCol = $sheet->getHighestColumn();
        $sheet->getStyle("A1:{$highestCol}1")->getFont()->setBold(true);

        $stream = fopen('php://temp', 'r+');
        $writer = new Xlsx($spreadsheet);
        $writer->save($stream);
        rewind($stream);
        $binary = (string) stream_get_contents($stream);
        fclose($stream);

        return $binary;
    }
}
