// src/app/services/movie.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Movie } from '../models/movie.model'; // Your Movie model

@Injectable({
  providedIn: 'root'
})

export class MovieService {
  private apiUrl = 'http://localhost:5000/api/movies'; // Your backend API URL

  constructor(private http: HttpClient) {}

  getMovies(): Observable<Movie[]> {
    return this.http.get<Movie[]>(this.apiUrl);
  }

  getMovieById(id: string): Observable<Movie> {
    return this.http.get<Movie>(`${this.apiUrl}/${id}`);
  }

  streamUrl(id: string): string {
    return `${this.apiUrl}/${id}/stream`;
  }

  search(query: string): Observable<Movie[]> {
    return this.http.get<Movie[]>(`${this.apiUrl}/search?q=${query}`);
  }
}