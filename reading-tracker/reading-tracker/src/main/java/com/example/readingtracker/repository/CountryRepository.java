package com.example.readingtracker.repository;

import com.example.readingtracker.model.Country;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CountryRepository extends JpaRepository<Country, Long> {}