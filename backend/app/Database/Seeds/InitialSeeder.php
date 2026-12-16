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
                'name'          => 'Admin User',
                'email'         => 'admin@example.com',
                'password_hash' => $passwordHash,
                'role'          => 'admin',
                'is_active'     => 1,
            ],
            [
                'name'          => 'Alice Sales',
                'email'         => 'alice@example.com',
                'password_hash' => $passwordHash,
                'role'          => 'user',
                'is_active'     => 1,
            ],
            [
                'name'          => 'Bob Sales',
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
                    'name'         => 'Rahul Sharma',
                    'country_code' => '+91',
                    'phone'        => '9876543210',
                    'status_id'    => $statusIds['New'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Initial inquiry received via website form.',
                    'next_date'    => date('Y-m-d', strtotime('+2 days')),
                ],
                [
                    'name'         => 'Priya Nair',
                    'country_code' => '+91',
                    'phone'        => '9822334455',
                    'status_id'    => $statusIds['Contacted'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Called customer; shared product brochure over email.',
                    'next_date'    => date('Y-m-d', strtotime('+3 days')),
                ],
                [
                    'name'         => 'John Miller',
                    'country_code' => '+1',
                    'phone'        => '4155550199',
                    'status_id'    => $statusIds['Interested'],
                    'created_by'   => $userIds['bob@example.com'],
                    'note'         => 'Demo scheduled with engineering team.',
                    'next_date'    => date('Y-m-d', strtotime('+1 day')),
                ],
                [
                    'name'         => 'Sarah Jenkins',
                    'country_code' => '+44',
                    'phone'        => '7700900123',
                    'status_id'    => $statusIds['Follow-up'],
                    'created_by'   => $userIds['admin@example.com'],
                    'note'         => 'Requested pricing proposal for 50 seats.',
                    'next_date'    => date('Y-m-d', strtotime('+5 days')),
                ],
                [
                    'name'         => 'Amitabh Verma',
                    'country_code' => '+91',
                    'phone'        => '9811223344',
                    'status_id'    => $statusIds['Converted'],
                    'created_by'   => $userIds['alice@example.com'],
                    'note'         => 'Signed annual contract and completed onboarding.',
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
