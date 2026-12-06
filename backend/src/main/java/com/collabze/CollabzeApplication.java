package com.collabze;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CollabzeApplication {

	public static void main(String[] args) {
		SpringApplication.run(CollabzeApplication.class, args);
	}

}
