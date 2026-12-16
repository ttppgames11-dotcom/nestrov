<?php

namespace App\Database\Seeds;

use CodeIgniter\Database\Seeder;

class InitialSeeder extends Seeder
{
    public function run()
    {
        $now = date('Y-m-d H:i:s');

        $statuses = [
            ['name' => 'New', 'color' => 'primary', 'is_active' => 1, 'sort_order' => 1],
            ['name' => 'Contacted', 'color' => 'info', 'is_active' => 1, 'sort_order' => 2],
            ['name' => 'Interested', 'color' => 'warning', 'is_active' => 1, 'sort_order' => 3],
            ['name' => 'Follow-up', 'color' => 'secondary', 'is_active' => 1, 'sort_order' => 4],
            ['name' => 'Converted', 'color' => 'success', 'is_active' => 1, 'sort_order' => 5],
            ['name' => 'Not Interested', 'color' => 'danger', 'is_active' => 1, 'sort_order' => 6],
        ];

        $statusIds = [];
        foreach ($statuses as $status) {
            $existing = $this->db->table('lead_statuses')->where('name', $status['name'])->get()->getRowArray();
            if ($existing) {
                $statusIds[$status['name']] = (int) $existing['id'];
            } else {
                $this->db->table('lead_statuses')->insert($status + [
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $statusIds[$status['name']] = (int) $this->db->insertID();
            }
        }

        $passwordHash = password_hash('Password@123', PASSWORD_BCRYPT);
        $users        = [
            [
                'name'          => 'Admin',
                'email'         => 'admin@example.com',
                'password_hash' => $passwordHash,
                'role'          => 'admin',
                'is_active'     => 1,
            ],
            [
                'name'          => 'Alice Carter',
                'email'         => 'alice@example.com',
                'password_hash' => $passwordHash,
                'role'          => 'user',
                'is_active'     => 1,
            ],
            [
                'name'          => 'Bob Jenkins',
                'email'         => 'bob@example.com',
                'password_hash' => $passwordHash,
                'role'          => 'user',
                'is_active'     => 1,
            ],
        ];

        $userIds = [];
        foreach ($users as $user) {
            $existing = $this->db->table('users')->where('email', $user['email'])->get()->getRowArray();
            if ($existing) {
                $userIds[$user['email']] = (int) $existing['id'];
            } else {
                $this->db->table('users')->insert($user + [
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $userIds[$user['email']] = (int) $this->db->insertID();
            }
        }

        if ($this->db->table('leads')->countAllResults() === 0) {
            $sampleLeads = [
                [
                    'name'          => 'Karan Mehta',
                    'email'         => 'karan@kinetixlabs.in',
                    'company'       => 'Kinetix Labs',
                    'job_title'     => 'Operations Lead',
                    'country_code'  => '+91',
                    'phone'         => '9876543210',
                    'status_id'     => $statusIds['New'],
                    'priority'      => 'high',
                    'source'        => 'Website',
                    'deal_value'    => 14500.00,
                    'city'          => 'Mumbai',
                    'notes'         => 'Requested enterprise annual seat breakdown.',
                    'created_by'    => $userIds['alice@example.com'],
                    'activity_type' => 'note',
                    'note'          => 'Inbound inquiry from contact form regarding annual plan.',
                    'next_date'     => date('Y-m-d'),
                ],
                [
                    'name'          => 'Sneha Kulkarni',
                    'email'         => 'sneha@vervehealth.co',
                    'company'       => 'Verve Health',
                    'job_title'     => 'Procurement Manager',
                    'country_code'  => '+91',
                    'phone'         => '9822334455',
                    'status_id'     => $statusIds['Contacted'],
                    'priority'      => 'medium',
                    'source'        => 'Referral',
                    'deal_value'    => 9200.00,
                    'city'          => 'Pune',
                    'notes'         => 'Comparing multi-branch billing workflow.',
                    'created_by'    => $userIds['alice@example.com'],
                    'activity_type' => 'call',
                    'note'          => 'Spoke on call and sent pricing sheet over email.',
                    'next_date'     => date('Y-m-d', strtotime('+2 days')),
                ],
                [
                    'name'          => 'Daniel Brooks',
                    'email'         => 'dbrooks@northstarlogistics.com',
                    'company'       => 'Northstar Logistics',
                    'job_title'     => 'VP Operations',
                    'country_code'  => '+1',
                    'phone'         => '4155550199',
                    'status_id'     => $statusIds['Interested'],
                    'priority'      => 'high',
                    'source'        => 'LinkedIn',
                    'deal_value'    => 28000.00,
                    'city'          => 'San Francisco',
                    'notes'         => 'Looking to migrate 40 reps from spreadsheets.',
                    'created_by'    => $userIds['bob@example.com'],
                    'activity_type' => 'meeting',
                    'note'          => 'Product walkthrough completed with regional sales leads.',
                    'next_date'     => date('Y-m-d', strtotime('+1 day')),
                ],
                [
                    'name'          => 'Hannah Reid',
                    'email'         => 'hannah@bridgestone.co.uk',
                    'company'       => 'Bridgestone Advisory',
                    'job_title'     => 'Partner',
                    'country_code'  => '+44',
                    'phone'         => '7700900123',
                    'status_id'     => $statusIds['Follow-up'],
                    'priority'      => 'high',
                    'source'        => 'Campaign',
                    'deal_value'    => 19500.00,
                    'city'          => 'London',
                    'notes'         => 'Needs GDPR compliance checklist prior to sign-off.',
                    'created_by'    => $userIds['admin@example.com'],
                    'activity_type' => 'email',
                    'note'          => 'Sent revised 50-seat proposal and security documentation.',
                    'next_date'     => date('Y-m-d'),
                ],
                [
                    'name'          => 'Vikram Joshi',
                    'email'         => 'vikram@finledger.in',
                    'company'       => 'FinLedger Technologies',
                    'job_title'     => 'CTO',
                    'country_code'  => '+91',
                    'phone'         => '9811223344',
                    'status_id'     => $statusIds['Converted'],
                    'priority'      => 'medium',
                    'source'        => 'Website',
                    'deal_value'    => 22000.00,
                    'city'          => 'Bengaluru',
                    'notes'         => 'Signed 12-month contract for 30 seats.',
                    'created_by'    => $userIds['alice@example.com'],
                    'activity_type' => 'meeting',
                    'note'          => 'Agreement signed, onboarding kickoff scheduled.',
                    'next_date'     => null,
                ],
                [
                    'name'          => 'Neha Deshmukh',
                    'email'         => 'neha@craftretail.in',
                    'company'       => 'Craft Retail Co',
                    'job_title'     => 'Head of Sales',
                    'country_code'  => '+91',
                    'phone'         => '9765432109',
                    'status_id'     => $statusIds['Interested'],
                    'priority'      => 'medium',
                    'source'        => 'Cold Call',
                    'deal_value'    => 11000.00,
                    'city'          => 'Hyderabad',
                    'notes'         => 'Interested in CSV bulk onboarding.',
                    'created_by'    => $userIds['alice@example.com'],
                    'activity_type' => 'call',
                    'note'          => 'Follow-up call scheduled to test sample CSV import.',
                    'next_date'     => date('Y-m-d', strtotime('-1 day')),
                ],
                [
                    'name'          => 'Marcus Chen',
                    'email'         => 'mchen@pacificcloud.sg',
                    'company'       => 'Pacific Cloud',
                    'job_title'     => 'Director',
                    'country_code'  => '+65',
                    'phone'         => '91234567',
                    'status_id'     => $statusIds['Contacted'],
                    'priority'      => 'low',
                    'source'        => 'Partner',
                    'deal_value'    => 6400.00,
                    'city'          => 'Singapore',
                    'notes'         => 'Initial discovery call done; reviewing internally.',
                    'created_by'    => $userIds['bob@example.com'],
                    'activity_type' => 'call',
                    'note'          => 'Left voicemail and sent calendar invite.',
                    'next_date'     => date('Y-m-d', strtotime('+4 days')),
                ],
                [
                    'name'          => 'Claire Dubois',
                    'email'         => 'claire@ateliernord.fr',
                    'company'       => 'Atelier Nord',
                    'job_title'     => 'Founder',
                    'country_code'  => '+33',
                    'phone'         => '612345678',
                    'status_id'     => $statusIds['Not Interested'],
                    'priority'      => 'low',
                    'source'        => 'Website',
                    'deal_value'    => 3500.00,
                    'city'          => 'Paris',
                    'notes'         => 'Budget frozen until next quarter.',
                    'created_by'    => $userIds['admin@example.com'],
                    'activity_type' => 'email',
                    'note'          => 'Confirmed they are deferring CRM purchase to Q3.',
                    'next_date'     => null,
                ],
            ];

            foreach ($sampleLeads as $item) {
                $this->db->table('leads')->insert([
                    'name'         => $item['name'],
                    'email'        => $item['email'],
                    'company'      => $item['company'],
                    'job_title'    => $item['job_title'],
                    'country_code' => $item['country_code'],
                    'phone'        => $item['phone'],
                    'status_id'    => $item['status_id'],
                    'priority'     => $item['priority'],
                    'source'       => $item['source'],
                    'deal_value'   => $item['deal_value'],
                    'city'         => $item['city'],
                    'notes'        => $item['notes'],
                    'created_by'   => $item['created_by'],
                    'created_at'   => $now,
                    'updated_at'   => $now,
                ]);
                $leadId = (int) $this->db->insertID();

                $this->db->table('lead_updates')->insert([
                    'lead_id'               => $leadId,
                    'status_id'             => $item['status_id'],
                    'activity_type'         => $item['activity_type'],
                    'message'               => $item['note'],
                    'next_interaction_date' => $item['next_date'],
                    'created_by'            => $item['created_by'],
                    'created_at'            => $now,
                ]);
            }
        }
    }
}
