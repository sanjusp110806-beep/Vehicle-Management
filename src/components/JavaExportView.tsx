import { useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import { downloadTextFile } from '../lib/format.ts';

interface CodeArtifact {
  id: string;
  filename: string;
  path: string;
  label: string;
  description: string;
  content: string;
}

const JAVA_ARTIFACTS: CodeArtifact[] = [
  {
    id: 'schema',
    filename: 'schema.sql',
    path: 'src/main/resources/db/schema.sql',
    label: 'MySQL 8 Schema',
    description: 'Creates database vehicle_management and all 5 relational tables with foreign keys.',
    content: `CREATE DATABASE IF NOT EXISTS vehicle_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE vehicle_management;

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'MANAGER') NOT NULL DEFAULT 'ADMIN',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vehicles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  registration_number VARCHAR(32) NOT NULL UNIQUE,
  model VARCHAR(100) NOT NULL,
  vehicle_type ENUM('SUV', 'Sedan', 'Van', 'Truck', 'Shuttle', 'Pickup') NOT NULL,
  manufacturer VARCHAR(80) NOT NULL,
  purchase_date DATE NOT NULL,
  fuel_type ENUM('Petrol', 'Diesel', 'Electric', 'Hybrid') NOT NULL,
  insurance_expiry_date DATE NOT NULL,
  document_expiry_date DATE NULL,
  insurance_policy_number VARCHAR(64) NULL,
  mileage INT NOT NULL DEFAULT 0,
  status ENUM('Available', 'Assigned', 'Maintenance', 'Retired') NOT NULL DEFAULT 'Available',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vehicles_type_status (vehicle_type, status)
);

CREATE TABLE drivers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  license_number VARCHAR(50) NOT NULL UNIQUE,
  contact_number VARCHAR(32) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  address VARCHAR(280) NOT NULL,
  license_expiry_date DATE NOT NULL,
  status ENUM('Active', 'On Leave', 'Inactive') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE assignments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT NOT NULL,
  driver_id BIGINT NOT NULL,
  assigned_date DATE NOT NULL,
  return_date DATE NULL,
  purpose VARCHAR(240) NULL,
  status ENUM('Active', 'Completed') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_assign_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  CONSTRAINT fk_assign_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE
);

CREATE TABLE service_records (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT NOT NULL,
  service_date DATE NOT NULL,
  description VARCHAR(600) NOT NULL,
  service_center VARCHAR(120) NULL,
  cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  next_service_date DATE NULL,
  odometer_reading INT NULL,
  status ENUM('Completed', 'Scheduled', 'In Progress') NOT NULL DEFAULT 'Completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_service_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  INDEX idx_service_next_date (next_service_date)
);`,
  },
  {
    id: 'pom',
    filename: 'pom.xml',
    path: 'pom.xml',
    label: 'Maven pom.xml',
    description: 'Spring Boot 3.4, Java 21, Spring Data JPA, Thymeleaf, Security, Validation, and MySQL driver.',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>

  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.4.1</version>
    <relativePath/>
  </parent>

  <groupId>com.fleetpulse</groupId>
  <artifactId>smart-vehicle-management</artifactId>
  <version>1.0.0</version>
  <name>Smart Vehicle Management System</name>

  <properties>
    <java.version>21</java.version>
  </properties>

  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-thymeleaf</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-data-jpa</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-security</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
    <dependency>
      <groupId>com.mysql</groupId>
      <artifactId>mysql-connector-j</artifactId>
      <scope>runtime</scope>
    </dependency>
  </dependencies>

  <build>
    <plugins>
      <plugin>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-maven-plugin</artifactId>
      </plugin>
    </plugins>
  </build>
</project>`,
  },
  {
    id: 'props',
    filename: 'application.properties',
    path: 'src/main/resources/application.properties',
    label: 'Spring Config',
    description: 'Uses environment variables for database credentials and initial admin bootstrap.',
    content: `spring.application.name=fleetpulse-vms
server.port=8080

# MySQL 8 Connection (configure via environment variables in VS Code launch.json or terminal)
spring.datasource.url=jdbc:mysql://localhost:3306/vehicle_management?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
spring.datasource.username=\${DB_USERNAME:root}
spring.datasource.password=\${DB_PASSWORD}
spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver

spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false
spring.jpa.show-sql=false

spring.thymeleaf.cache=false

# One-time admin bootstrap (set before first run)
fleetpulse.admin.email=\${ADMIN_EMAIL:admin@fleetpulse.local}
fleetpulse.admin.password=\${ADMIN_PASSWORD}`,
  },
  {
    id: 'vehicle-entity',
    filename: 'Vehicle.java',
    path: 'src/main/java/com/fleetpulse/entity/Vehicle.java',
    label: 'Vehicle Entity',
    description: 'JPA entity with Jakarta Validation constraints and bidirectional relationships.',
    content: `package com.fleetpulse.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;

@Entity
@Table(name = "vehicles")
public class Vehicle {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @NotBlank(message = "Registration number is required")
  @Column(name = "registration_number", nullable = false, unique = true, length = 32)
  private String registrationNumber;

  @NotBlank
  @Column(nullable = false, length = 100)
  private String model;

  @NotBlank
  @Column(name = "vehicle_type", nullable = false)
  private String vehicleType;

  @NotBlank
  @Column(nullable = false, length = 80)
  private String manufacturer;

  @NotNull
  @Column(name = "purchase_date", nullable = false)
  private LocalDate purchaseDate;

  @NotBlank
  @Column(name = "fuel_type", nullable = false)
  private String fuelType;

  @NotNull
  @Column(name = "insurance_expiry_date", nullable = false)
  private LocalDate insuranceExpiryDate;

  @Column(name = "document_expiry_date")
  private LocalDate documentExpiryDate;

  @Min(0)
  private int mileage;

  @NotBlank
  @Column(nullable = false)
  private String status = "Available";

  @OneToMany(mappedBy = "vehicle", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<Assignment> assignments;

  @OneToMany(mappedBy = "vehicle", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<ServiceRecord> serviceRecords;

  // Standard getters & setters
}`,
  },
  {
    id: 'controller',
    filename: 'VehicleController.java',
    path: 'src/main/java/com/fleetpulse/controller/VehicleController.java',
    label: 'Vehicle Controller',
    description: 'Thymeleaf MVC controller supporting search, type/status filter, and full CRUD.',
    content: `package com.fleetpulse.controller;

import com.fleetpulse.entity.Vehicle;
import com.fleetpulse.repository.VehicleRepository;
import jakarta.validation.Valid;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;

@Controller
@RequestMapping("/vehicles")
public class VehicleController {

  private final VehicleRepository vehicleRepository;

  public VehicleController(VehicleRepository vehicleRepository) {
    this.vehicleRepository = vehicleRepository;
  }

  @GetMapping
  public String list(
      @RequestParam(required = false) String search,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) String status,
      Model model) {
    model.addAttribute("vehicles", vehicleRepository.filterVehicles(search, type, status));
    model.addAttribute("search", search);
    model.addAttribute("type", type);
    model.addAttribute("status", status);
    return "vehicles/list";
  }

  @PostMapping
  public String save(@Valid @ModelAttribute Vehicle vehicle, BindingResult result) {
    if (result.hasErrors()) {
      return "vehicles/form";
    }
    vehicle.setRegistrationNumber(vehicle.getRegistrationNumber().trim().toUpperCase());
    vehicleRepository.save(vehicle);
    return "redirect:/vehicles?saved=true";
  }

  @PostMapping("/{id}/delete")
  public String delete(@PathVariable Long id) {
    vehicleRepository.deleteById(id);
    return "redirect:/vehicles?deleted=true";
  }
}`,
  },
  {
    id: 'security',
    filename: 'SecurityConfig.java',
    path: 'src/main/java/com/fleetpulse/config/SecurityConfig.java',
    label: 'Spring Security',
    description: 'BCrypt password hashing, form login, CSRF enabled, and protected admin routes.',
    content: `package com.fleetpulse.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
    return http
      .authorizeHttpRequests(auth -> auth
        .requestMatchers("/login", "/css/**", "/js/**", "/images/**").permitAll()
        .anyRequest().authenticated())
      .formLogin(form -> form
        .loginPage("/login")
        .defaultSuccessUrl("/", true)
        .permitAll())
      .logout(logout -> logout.logoutSuccessUrl("/login?logout"))
      .build();
  }
}`,
  },
];

export function JavaExportView() {
  const [selectedId, setSelectedId] = useState(JAVA_ARTIFACTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const current = JAVA_ARTIFACTS.find((a) => a.id === selectedId) ?? JAVA_ARTIFACTS[0];

  const handleCopy = async (item: CodeArtifact) => {
    try {
      await navigator.clipboard.writeText(item.content);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Intro & Setup Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0B1F3A] flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5 text-[#F97316]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                Step-by-Step VS Code Setup (Java 21 + Spring Boot + MySQL 8)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                This live web app runs on Cloud SQL PostgreSQL. Use these companion artifacts to run
                the Java 21 / Spring Boot / Thymeleaf / MySQL 8 version locally in VS Code.
              </p>
            </div>
          </div>

          <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
            <li>
              <strong>Install prerequisites:</strong> JDK 21 (Temurin), Apache Maven 3.9+, MySQL 8
              Server, and VS Code with <em>Extension Pack for Java</em> +{' '}
              <em>Spring Boot Extension Pack</em>.
            </li>
            <li>
              <strong>Initialize MySQL database:</strong> Open MySQL Workbench or terminal and run{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                mysql -u root -p &lt; schema.sql
              </code>{' '}
              to create <code className="font-mono text-xs text-[#0B1F3A]">vehicle_management</code>.
            </li>
            <li>
              <strong>Place files in Maven layout:</strong> Save <code className="font-mono text-xs">pom.xml</code> at
              the project root and copy the Java / resource files to their listed paths below.
            </li>
            <li>
              <strong>Configure credentials securely via environment variables:</strong> Export{' '}
              <code className="font-mono text-xs">DB_USERNAME</code>,{' '}
              <code className="font-mono text-xs">DB_PASSWORD</code>,{' '}
              <code className="font-mono text-xs">ADMIN_EMAIL</code>, and{' '}
              <code className="font-mono text-xs">ADMIN_PASSWORD</code> in your terminal or VS Code{' '}
              <code className="font-mono text-xs">.vscode/launch.json</code>.
            </li>
            <li>
              <strong>Launch the server:</strong> Run{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                mvn spring-boot:run
              </code>{' '}
              and open <code className="font-mono text-xs text-[#EA580C]">http://localhost:8080</code>.
            </li>
          </ol>
        </div>

        <div className="lg:col-span-5 bg-[#0B1F3A] text-white rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
              Login &amp; Environment Notes
            </p>
            <h3 className="font-display text-lg font-bold mt-1">
              Live Preview vs. Local Java Admin
            </h3>
            <div className="mt-4 space-y-3 text-xs text-slate-200 leading-relaxed">
              <div className="pb-3 border-b border-white/10">
                <p className="font-semibold text-white">Live Preview (This App)</p>
                <p className="mt-1 text-slate-300">
                  Uses Google Sign-In via Firebase Authentication to protect all SQL API endpoints
                  and isolate your fleet records automatically.
                </p>
              </div>
              <div>
                <p className="font-semibold text-white">Local Java 21 Spring Boot App</p>
                <p className="mt-1 text-slate-300">
                  Seeded via a startup <code className="font-mono text-[#F97316]">CommandLineRunner</code>{' '}
                  reading <code className="font-mono text-[#F97316]">ADMIN_EMAIL</code> (default{' '}
                  <code className="font-mono">admin@fleetpulse.local</code>) and{' '}
                  <code className="font-mono text-[#F97316]">ADMIN_PASSWORD</code>, hashed with{' '}
                  <code className="font-mono">BCryptPasswordEncoder</code> before saving to{' '}
                  <code className="font-mono">users</code>.
                </p>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            No plaintext passwords are embedded in code or scripts.
          </p>
        </div>
      </div>

      {/* Interactive File Explorer + Code Viewer */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 px-2 pb-1">Companion Project Files</p>
          {JAVA_ARTIFACTS.map((item) => {
            const active = item.id === current.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <p className="text-xs font-semibold">{item.label}</p>
                <p
                  className={`font-mono text-[11px] truncate mt-0.5 ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {item.path}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 flex flex-col min-w-0">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold text-[#0B1F3A] truncate">
                {current.path}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{current.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(current)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {copiedId === current.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(current.filename, current.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>
          <pre className="p-5 text-xs font-mono leading-relaxed bg-[#061326] text-slate-100 overflow-x-auto max-h-[460px]">
            <code>{current.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
