## ADDED Requirements

### Requirement: Grants from occupancy
The system SHALL keep, for every current member of a group and every space the group occupies, one allow grant with the origin `occupancy` to that space, without schedule or use limit and valid for the intersection of the validity of the membership and of the occupancy, SHALL create, change and delete these grants as members and occupancies change, and SHALL NOT allow creating, modifying or deleting them through the grant operations.

#### Scenario: A new member gets access to the occupied unit
- **WHEN** a subject is added to a group that occupies unit 5B
- **THEN** the subject has an allow grant with the origin `occupancy` to 5B, which covers the doors of the path to 5B

#### Scenario: Leaving the group removes the access
- **WHEN** that subject is removed from the group, or the group stops occupying 5B
- **THEN** that grant no longer exists and no longer opens any access point

#### Scenario: Validity is the intersection
- **WHEN** a membership is valid until day 20 and the occupancy until day 30
- **THEN** the grant from occupancy is valid until day 20

#### Scenario: Manual operation on an occupancy grant
- **WHEN** a caller deletes a grant with the origin `occupancy` through the grant operations
- **THEN** the system responds with HTTP 400 and the grant is kept

#### Scenario: A manual deny still wins
- **WHEN** a member with an occupancy grant to 5B also has a manual deny grant to 5B
- **THEN** the decision at the door of 5B is deny with the reason `explicit_deny`
