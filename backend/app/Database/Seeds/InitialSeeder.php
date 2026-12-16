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
                    'name'         => 'Karan Mehta',
                    'country_code' => '+91',
                    'phone'        => '9876543210',
                    'status_id'    => $statusIds['New'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Inbound inquiry from contact form regarding annual plan.',
                    'next_date'    => date('Y-m-d', strtotime('+2 days')),
                ],
                [
                    'name'         => 'Sneha Kulkarni',
                    'country_code' => '+91',
                    'phone'        => '9822334455',
                    'status_id'    => $statusIds['Contacted'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Spoke on call and sent pricing sheet over email.',
                    'next_date'    => date('Y-m-d', strtotime('+3 days')),
                ],
                [
                    'name'         => 'Daniel Brooks',
                    'country_code' => '+1',
                    'phone'        => '4155550199',
                    'status_id'    => $statusIds['Interested'],
                    'created_by'   => $userIds['bob@example.com'],
                    'note'         => 'Walkthrough scheduled for Friday morning.',
                    'next_date'    => date('Y-m-d', strtotime('+1 day')),
                ],
                [
                    'name'         => 'Hannah Reid',
                    'country_code' => '+44',
                    'phone'        => '7700900123',
                    'status_id'    => $statusIds['Follow-up'],
                    'created_by'   => $userIds['admin@example.com'],
                    'note'         => 'Asked for updated quote covering 50 seats.',
                    'next_date'    => date('Y-m-d', strtotime('+5 days')),
                ],
                [
                    'name'         => 'Vikram Joshi',
                    'country_code' => '+91',
                    'phone'        => '9811223344',
                    'status_id'    => $statusIds['Converted'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Agreement signed, onboarding started.',
                    'next_date'    => null,
                ],
            ];

            foreach ($sampleLeads as $item) {
                $this->db->table('leads')->insert([
                    'name'         => $item['name'],
                    'country_code' => $item['country_code'],
                    'phone'        => $item['phone'],
                    'status_id'    => $item['status_id'],
                    'created_by'   => $item['created_by'],
                    'created_at'   => $now,
                    'updated_at'   => $now,
                ]);
                $leadId = (int) $this->db->insertID();

                $this->db->table('lead_updates')->insert([
                    'lead_id'               => $leadId,
                    'status_id'             => $item['status_id'],
                    'message'               => $item['note'],
                    'next_interaction_date' => $item['next_date'],
                    'created_by'            => $item['created_by'],
                    'created_at'            => $now,
                ]);
            }
        }
    }
}
