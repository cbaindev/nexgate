# space-categories Specification

## Purpose
Categorías del árbol de cada organización (D-50): las seis por omisión con su peso, las propias que se crean, y cómo se renombran, se repesan y se borran; su peso ordena entre hermanos los espacios y las puertas de todas las propiedades.

## Requirements

### Requirement: Default tree categories
Every organization SHALL have, from the creation of its first site, six default tree categories with name and weight: Acceso 1, Circulación 2, Sector 3, Nivel 4, Común 5 and Unidad 6. Each type SHALL have a fixed default category: doors, gates, barriers and turnstiles Acceso; elevators Circulación; buildings, lots, car parks and zones Sector; floors Nivel; common areas Común; units and parkings Unidad.

#### Scenario: Categories of a new organization
- **WHEN** an organization creates its first site and a caller lists the tree categories
- **THEN** the system responds with HTTP 200 and the six default categories with their weights, ordered by weight

#### Scenario: Default category of a type
- **WHEN** a caller creates a space of the car park type without a category
- **THEN** the space has the default category of the sector key, whatever its current name

#### Scenario: Default categories of other organizations
- **WHEN** two organizations have sites and a caller of the first lists the tree categories
- **THEN** only the categories of the first organization are listed

### Requirement: Tree category management
The system SHALL allow creating tree categories with a name of 1 to 60 characters unique in the organization ignoring case and a weight from 1 to 99, and modifying the name and weight of any category. It SHALL allow deleting only categories created by the organization that no space or access point uses. Listing SHALL require the spaces read permission in any scope; creating, modifying and deleting, the spaces manage permission over the whole organization.

#### Scenario: Create a category
- **WHEN** a caller with the spaces manage permission over the whole organization creates the category "Servicios" with weight 7
- **THEN** the system responds with HTTP 201 and the category, and it is listed after Unidad

#### Scenario: Change the weight of a default category
- **WHEN** a caller changes the weight of Unidad to 2
- **THEN** the system responds with HTTP 200 and the spaces and access points of that category are ordered with weight 2 from then on

#### Scenario: Duplicate name
- **WHEN** a caller creates or renames a category with the name of another category of the organization, ignoring case
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and nothing changes

#### Scenario: Invalid name or weight
- **WHEN** a caller creates or modifies a category with an empty name, a name longer than 60 characters or a weight below 1 or above 99
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: Delete an unused category
- **WHEN** a caller deletes a category created by the organization that no space or access point uses
- **THEN** the system responds with HTTP 204 and the category is no longer listed

#### Scenario: Delete a category in use or by default
- **WHEN** a caller deletes a category that a space or access point uses, or a default category
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the category is kept

#### Scenario: Site-scoped administrator
- **WHEN** a caller with the spaces manage permission only over one site lists the categories and then tries to modify one
- **THEN** the list responds with HTTP 200 and the modification with HTTP 403

#### Scenario: Category of another organization
- **WHEN** a caller modifies or deletes a category that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for a category that does not exist, and nothing changes
