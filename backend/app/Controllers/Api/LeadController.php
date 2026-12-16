<?php

namespace App\Controllers\Api;

use App\Libraries\AuthContext;
use App\Models\LeadModel;
use App\Models\LeadStatusModel;
use App\Models\LeadUpdateModel;
use CodeIgniter\HTTP\ResponseInterface;
use Config\Database;
use DateTime;
use Throwable;

class LeadController extends BaseApiController
{
    public function index(): ResponseInterface
    {
        $filters = [
            'search'     => (string) ($this->request->getGet('search') ?? ''),
            'status_id'  => $this->request->getGet('status_id'),
            'created_by' => $this->request->getGet('created_by'),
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

        $updateModel = new LeadUpdateModel();
        $updates     = $updateModel->getByLeadId($id);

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

        $leadModel->update($id, $validated['payload']);
        $updated = $leadModel->findWithDetails($id);

        return $this->success(['lead' => $updated], 'Lead updated successfully.');
    }

    public function updateStatus(int $id): ResponseInterface
    {
        $leadModel = new LeadModel();
        $existing  = $leadModel->find($id);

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

        if ((int) $status['is_active'] !== 1 && $statusId !== (int) $existing['status_id']) {
            return $this->validationError(['status_id' => 'Selected lead status is inactive.']);
        }

        $leadModel->update($id, ['status_id' => $statusId]);

        return $this->success(['lead' => $leadModel->findWithDetails($id)], 'Lead status updated.');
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
        $message             = trim((string) ($input['message'] ?? ''));
        $nextInteractionDate = trim((string) ($input['next_interaction_date'] ?? ''));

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
            return $this->validationError(['file' => 'Please upload a valid CSV file.']);
        }

        $ext = strtolower($file->getClientExtension());
        if ($ext !== 'csv') {
            return $this->validationError(['file' => 'Only CSV (.csv) files are supported.']);
        }

        if ($file->getSize() > 5 * 1024 * 1024) {
            return $this->validationError(['file' => 'CSV file size must not exceed 5 MB.']);
        }

        $handle = fopen($file->getTempName(), 'rb');
        if ($handle === false) {
            return $this->error('Unable to read uploaded CSV file.', 500);
        }

        $rawHeaders = fgetcsv($handle);
        if (! is_array($rawHeaders) || $rawHeaders === []) {
            fclose($handle);

            return $this->validationError(['file' => 'The CSV file is empty or missing a header row.']);
        }

        // Strip UTF-8 BOM if present on the first header cell
        $rawHeaders[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $rawHeaders[0]) ?? '';

        $colMap = $this->mapCsvHeaders($rawHeaders);
        $missingCols = [];
        foreach (['name', 'country_code', 'phone', 'status'] as $requiredCol) {
            if (! array_key_exists($requiredCol, $colMap)) {
                $missingCols[] = $requiredCol;
            }
        }

        if ($missingCols !== []) {
            fclose($handle);

            return $this->validationError([
                'file' => 'Missing required CSV columns: ' . implode(', ', $missingCols) . '. Expected headers: name, country_code, phone, status.',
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

        while (($row = fgetcsv($handle)) !== false) {
            $rowNumber++;

            // Skip completely empty lines
            if ($row === [null] || count(array_filter($row, static fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }

            $totalRows++;

            $rawName        = trim((string) ($row[$colMap['name']] ?? ''));
            $rawCountryCode = trim((string) ($row[$colMap['country_code']] ?? ''));
            $rawPhone       = trim((string) ($row[$colMap['phone']] ?? ''));
            $rawStatus      = trim((string) ($row[$colMap['status']] ?? ''));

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
                    $rowErrors[] = sprintf('Duplicate phone (%s %s) already appeared at CSV row %d.', $countryCode, $phone, $seenPhones[$compositeKey]);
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
                'country_code' => $countryCode,
                'phone'        => $phone,
                'status_id'    => (int) $matchedStatus['id'],
                'created_by'   => AuthContext::id(),
            ]);

            $seenPhones[$countryCode . '|' . $phone] = $rowNumber;
            $successCount++;
        }

        fclose($handle);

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
            'created_by' => $this->request->getGet('created_by'),
        ];

        $leadModel = new LeadModel();
        $leads     = $leadModel->getAllFilteredLeads($this->authUser(), $filters);

        $stream = fopen('php://temp', 'r+');
        fputcsv($stream, [
            'Lead ID',
            'Name',
            'Country Code',
            'Phone',
            'Status',
            'Created By',
            'Creator Email',
            'Created At',
            'Updated At',
        ]);

        foreach ($leads as $lead) {
            fputcsv($stream, [
                $lead['id'],
                $lead['name'],
                $lead['country_code'],
                $lead['phone'],
                $lead['status_name'] ?? '',
                $lead['creator_name'] ?? '',
                $lead['creator_email'] ?? '',
                $lead['created_at'],
                $lead['updated_at'],
            ]);
        }

        rewind($stream);
        $csvContent = (string) stream_get_contents($stream);
        fclose($stream);

        $filename = 'leads_export_' . date('Y-m-d_His') . '.csv';

        return $this->response
            ->setStatusCode(200)
            ->setHeader('Content-Type', 'text/csv; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $filename . '"')
            ->setBody($csvContent);
    }

    public function importTemplate(): ResponseInterface
    {
        $stream = fopen('php://temp', 'r+');
        fputcsv($stream, ['name', 'country_code', 'phone', 'status']);
        fputcsv($stream, ['Jane Doe', '+91', '9876501234', 'New']);
        fputcsv($stream, ['Mark Taylor', '+1', '4155550142', 'Contacted']);
        rewind($stream);
        $csvContent = (string) stream_get_contents($stream);
        fclose($stream);

        return $this->response
            ->setStatusCode(200)
            ->setHeader('Content-Type', 'text/csv; charset=utf-8')
            ->setHeader('Content-Disposition', 'attachment; filename="leads_import_template.csv"')
            ->setBody($csvContent);
    }

    /**
     * @param array<string, mixed> $lead
     */
    private function canAccessLead(array $lead): bool
    {
        return AuthContext::isAdmin() || (int) $lead['created_by'] === AuthContext::id();
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    private function validateLeadInput(array $input, ?int $excludeLeadId = null, ?int $existingStatusId = null): array
    {
        $name        = trim((string) ($input['name'] ?? ''));
        $countryCode = LeadModel::normalizeCountryCode((string) ($input['country_code'] ?? ''));
        $phone       = LeadModel::normalizePhone((string) ($input['phone'] ?? ''));
        $statusId    = (int) ($input['status_id'] ?? 0);

        $errors = [];

        if ($name === '') {
            $errors['name'] = 'Lead name is required.';
        } elseif (mb_strlen($name) < 2 || mb_strlen($name) > 150) {
            $errors['name'] = 'Lead name must be between 2 and 150 characters.';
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
                'country_code' => $countryCode,
                'phone'        => $phone,
                'status_id'    => $statusId,
            ],
        ];
    }

    /**
     * Maps normalized CSV header columns to canonical fields.
     *
     * @param list<string|null> $rawHeaders
     * @return array<string, int>
     */
    private function mapCsvHeaders(array $rawHeaders): array
    {
        $aliases = [
            'name'         => ['name', 'lead_name', 'full_name', 'customer_name'],
            'country_code' => ['country_code', 'countrycode', 'code', 'dial_code'],
            'phone'        => ['phone', 'phone_number', 'phonenumber', 'mobile', 'contact_number'],
            'status'       => ['status', 'lead_status', 'status_name'],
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
}
